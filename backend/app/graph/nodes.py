from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from langgraph.types import interrupt

from app.graph.state import ScoutGraphState
from app.schemas.market_brief import (
    MarketBrief,
    RunNotes,
    StrategyRecommendations,
)
from app.schemas.request import (
    ActivityEvent,
    ClarificationPayload,
    HiringRequest,
    NormalizedJobPosting,
    WorkflowStage,
)
from app.services.analysis import (
    build_confidence_evidence,
    compute_recency_distribution,
    compute_salary_stats,
    compute_top_employers,
    deduplicate_postings,
    determine_hiring_outlook,
)
from app.services.llm import LLMService
from app.services.skills import aggregate_skill_counts
from app.tools.adzuna import AdzunaClient


def _utc_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _clock_hms() -> str:
    return datetime.now().strftime("%H:%M:%S")


def build_initial_stages() -> list[WorkflowStage]:
    return [
        WorkflowStage(
            key="understanding",
            label="Understanding hiring requirements",
            description="Validating role clarity and location specificity",
            status="pending",
        ),
        WorkflowStage(
            key="planning",
            label="Planning the job search",
            description="Selecting target market country and query parameters",
            status="pending",
        ),
        WorkflowStage(
            key="fetching",
            label="Fetching job postings",
            description="Retrieving paginated postings from Adzuna Jobs API",
            status="pending",
        ),
        WorkflowStage(
            key="deduplicating",
            label="Removing duplicate postings",
            description="Hash-matching employer, title, and URL signatures",
            status="pending",
        ),
        WorkflowStage(
            key="broadening",
            label="Expanding the search when necessary",
            description="Widening query scope if initial volume is insufficient (max 2 retries)",
            status="pending",
        ),
        WorkflowStage(
            key="analyzing",
            label="Analysing market data",
            description="Computing salary percentiles, skills frequency, and demand",
            status="pending",
        ),
        WorkflowStage(
            key="generating",
            label="Generating the final market brief",
            description="Synthesizing evidence-backed insights and recommendations",
            status="pending",
        ),
    ]


def _update_stages(
    stages: list[WorkflowStage],
    updates: dict[str, tuple[str, str | None]],
) -> list[WorkflowStage]:
    next_stages: list[WorkflowStage] = []
    for stage in stages:
        if stage.key in updates:
            status_val, desc_val = updates[stage.key]
            next_stages.append(
                stage.model_copy(
                    update={
                        "status": status_val,
                        "description": desc_val if desc_val is not None else stage.description,
                    }
                )
            )
        else:
            next_stages.append(stage)
    return next_stages


def _prepend_event(
    existing: list[ActivityEvent],
    title: str,
    detail: str,
    level: str = "info",
) -> list[ActivityEvent]:
    event = ActivityEvent(
        timestamp=_clock_hms(),
        title=title,
        detail=detail,
        level=level,
    )
    return [event, *existing]


class GraphNodes:
    def __init__(self, adzuna_client: AdzunaClient, llm_service: LLMService) -> None:
        self.adzuna_client = adzuna_client
        self.llm_service = llm_service

    async def intake_request(self, state: ScoutGraphState) -> dict[str, Any]:
        req = state["request"]
        stages = state.get("stages") or build_initial_stages()
        stages = _update_stages(
            stages,
            {
                "understanding": ("in_progress", "Parsing hiring brief and checking clarity"),
            },
        )
        events = _prepend_event(
            state.get("activity_log") or [],
            "Hiring request received",
            f"Evaluating {req.job_role} in {req.location} ({req.seniority}, {req.currency}).",
            "info",
        )
        return {
            "clarified_request": req,
            "clarifications_applied": [],
            "clarification_status": "not_needed",
            "retry_count": 0,
            "seen_query_keys": [],
            "queries_executed": [],
            "raw_postings": [],
            "unique_postings": [],
            "total_fetched": 0,
            "duplicates_removed": 0,
            "fatal_api_error": False,
            "api_errors": [],
            "limitations": [],
            "status": "running",
            "current_stage": "understanding",
            "current_operation": "Understanding hiring requirements and evaluating request clarity...",
            "stages": stages,
            "activity_log": events,
            "updated_at": _utc_iso(),
        }

    async def validate_clarity(self, state: ScoutGraphState) -> dict[str, Any]:
        req = state["request"]
        assessment = await self.llm_service.assess_request_clarity(req)
        stages = list(state.get("stages") or build_initial_stages())
        events = list(state.get("activity_log") or [])

        if not assessment.is_clear:
            stages = _update_stages(
                stages,
                {
                    "understanding": ("in_progress", "Awaiting user clarification on ambiguous brief"),
                },
            )
            events = _prepend_event(
                events,
                "Clarification required",
                assessment.reason,
                "warning",
            )
            return {
                "clarity_assessment": assessment,
                "clarification_status": "awaiting_input",
                "status": "running",
                "current_stage": "understanding",
                "current_operation": "Preparing clarification questions for ambiguous brief...",
                "stages": stages,
                "activity_log": events,
                "updated_at": _utc_iso(),
            }

        stages = _update_stages(
            stages,
            {
                "understanding": ("completed", "Hiring brief verified as clear"),
                "planning": ("in_progress", "Designing search queries and market scope"),
            },
        )
        events = _prepend_event(
            events,
            "Hiring brief validated",
            "Request is sufficiently specific; proceeding directly to search planning.",
            "success",
        )
        return {
            "clarity_assessment": assessment,
            "clarification_status": "not_needed",
            "status": "running",
            "current_stage": "planning",
            "current_operation": "Planning job search strategy and target market parameters...",
            "stages": stages,
            "activity_log": events,
            "updated_at": _utc_iso(),
        }

    async def clarify_request(self, state: ScoutGraphState) -> dict[str, Any]:
        req = state["request"]
        assessment = state["clarity_assessment"]
        payload = ClarificationPayload(
            thread_id=state["thread_id"],
            original_request=f"{req.job_role}, {req.location}",
            reason=assessment.reason,
            questions=assessment.questions,
        )
        answers = interrupt(payload.model_dump())

        answer_map = answers if isinstance(answers, dict) else {}
        updated_fields: dict[str, Any] = {}
        applied_notes: list[str] = []

        for question in assessment.questions:
            raw_val = answer_map.get(question.id) or answer_map.get(question.field_name)
            if raw_val is None:
                continue
            val = str(raw_val).strip()
            if not val:
                continue
            if question.field_name == "additional_requirements":
                existing_req = req.additional_requirements
                updated_fields["additional_requirements"] = f"{existing_req}; {val}".strip("; ")
            elif question.field_name in {"job_role", "location", "seniority", "work_arrangement"}:
                updated_fields[question.field_name] = val
            applied_notes.append(f"{question.field_name}={val}")

        for direct_key in ("job_role", "location", "seniority", "work_arrangement"):
            if direct_key in answer_map and direct_key not in updated_fields:
                direct_val = str(answer_map[direct_key]).strip()
                if direct_val:
                    updated_fields[direct_key] = direct_val
                    applied_notes.append(f"{direct_key}={direct_val}")

        clarified = HiringRequest(**{**req.model_dump(), **updated_fields})
        stages = _update_stages(
            list(state.get("stages") or build_initial_stages()),
            {
                "understanding": ("completed", "Paused for human clarification, then resumed"),
                "planning": ("in_progress", "Planning search queries from clarified brief"),
            },
        )
        events = _prepend_event(
            list(state.get("activity_log") or []),
            "Paused for human clarification → Resumed",
            f"Resolved '{req.job_role}, {req.location}' to {clarified.job_role} · {clarified.location} · {clarified.seniority}.",
            "success",
        )
        return {
            "clarified_request": clarified,
            "clarifications_applied": applied_notes,
            "clarification_status": "resolved",
            "status": "running",
            "current_stage": "planning",
            "current_operation": "Planning targeted job search queries after clarification...",
            "stages": stages,
            "activity_log": events,
            "updated_at": _utc_iso(),
        }

    async def plan_search(self, state: ScoutGraphState) -> dict[str, Any]:
        req = state.get("clarified_request") or state["request"]
        plan = await self.llm_service.generate_search_plan(req)
        stages = _update_stages(
            list(state.get("stages") or build_initial_stages()),
            {
                "understanding": ("completed", None),
                "planning": ("completed", f"Target market: {plan.country_code.upper()} · {plan.primary_query.what}"),
                "fetching": ("in_progress", "Querying Adzuna Jobs API (Attempt 1 of 3)"),
            },
        )
        events = _prepend_event(
            list(state.get("activity_log") or []),
            "Search plan generated",
            f"Planned primary query \"{plan.primary_query.what}\" in \"{plan.primary_query.where or plan.country_code.upper()}\" ({len(plan.broadened_queries)} fallback tiers).",
            "info",
        )
        return {
            "search_plan": plan,
            "active_query": plan.primary_query,
            "current_stage": "fetching",
            "current_operation": f"Fetching job postings for '{plan.primary_query.what}' from Adzuna Jobs API...",
            "stages": stages,
            "activity_log": events,
            "updated_at": _utc_iso(),
        }

    async def fetch_jobs(self, state: ScoutGraphState) -> dict[str, Any]:
        req = state.get("clarified_request") or state["request"]
        plan = state["search_plan"]
        active_query = state["active_query"]
        retry_count = state.get("retry_count", 0)
        seen_keys = {tuple(k) for k in (state.get("seen_query_keys") or [])}

        full_time_flag = True if req.employment_type == "Full-time" else None
        contract_flag = True if req.employment_type == "Contract" else None

        result = await self.adzuna_client.search_jobs(
            country_code=plan.country_code,
            what=active_query.what,
            where=active_query.where,
            target_postings=req.target_postings,
            full_time=full_time_flag,
            contract=contract_flag,
            seen_query_keys=seen_keys,
        )

        existing_raw = list(state.get("raw_postings") or [])
        combined_raw: list[NormalizedJobPosting] = [*existing_raw, *result.postings]
        queries_executed = list(state.get("queries_executed") or [])
        query_label = f"{active_query.what} @ {active_query.where or plan.country_code.upper()}"
        if query_label not in queries_executed:
            queries_executed.append(query_label)

        api_errors = list(state.get("api_errors") or [])
        for err in result.errors:
            if err not in api_errors:
                api_errors.append(err)

        events = list(state.get("activity_log") or [])
        if result.errors and not result.postings:
            events = _prepend_event(
                events,
                "Job API request returned an error",
                result.errors[0],
                "error",
            )
        else:
            events = _prepend_event(
                events,
                "Job postings retrieved",
                f"Fetched {len(result.postings)} postings across {result.pages_fetched} Adzuna API page(s) (Attempt {retry_count + 1} of 3).",
                "info",
            )

        stages = _update_stages(
            list(state.get("stages") or build_initial_stages()),
            {
                "fetching": ("completed", f"Fetched {len(combined_raw)} raw postings across {retry_count + 1} attempt(s)"),
                "deduplicating": ("in_progress", "Hash-matching employer, title, and URL signatures"),
            },
        )
        return {
            "raw_postings": combined_raw,
            "total_fetched": len(combined_raw),
            "seen_query_keys": [tuple(k) for k in seen_keys],
            "queries_executed": queries_executed,
            "fatal_api_error": bool(state.get("fatal_api_error", False) or result.fatal_error),
            "api_errors": api_errors,
            "current_stage": "deduplicating",
            "current_operation": "Removing duplicate job postings and checking sample coverage...",
            "stages": stages,
            "activity_log": events,
            "updated_at": _utc_iso(),
        }

    async def deduplicate_jobs(self, state: ScoutGraphState) -> dict[str, Any]:
        req = state.get("clarified_request") or state["request"]
        raw_postings = list(state.get("raw_postings") or [])
        unique, dup_count = deduplicate_postings(raw_postings, req)

        events = _prepend_event(
            list(state.get("activity_log") or []),
            "Deduplication completed",
            f"Retained {len(unique)} relevant unique postings; removed {dup_count} duplicate entries.",
            "info",
        )
        stages = _update_stages(
            list(state.get("stages") or build_initial_stages()),
            {
                "deduplicating": ("completed", f"{len(unique)} unique postings retained ({dup_count} duplicates removed)"),
            },
        )
        return {
            "unique_postings": unique,
            "duplicates_removed": dup_count,
            "current_stage": "deduplicating",
            "current_operation": f"Evaluated coverage: {len(unique)} unique postings found.",
            "stages": stages,
            "activity_log": events,
            "updated_at": _utc_iso(),
        }

    async def broaden_search(self, state: ScoutGraphState) -> dict[str, Any]:
        retry_count = state.get("retry_count", 0)
        plan = state["search_plan"]
        next_retry = retry_count + 1
        broadened_index = min(retry_count, len(plan.broadened_queries) - 1)
        next_query = plan.broadened_queries[broadened_index]
        current_unique = len(state.get("unique_postings") or [])

        stages = _update_stages(
            list(state.get("stages") or build_initial_stages()),
            {
                "broadening": ("in_progress", f"Retry {next_retry} of 2: {next_query.strategy_note}"),
                "fetching": ("in_progress", f"Querying Adzuna Jobs API (Attempt {next_retry + 1} of 3)"),
            },
        )
        events = _prepend_event(
            list(state.get("activity_log") or []),
            "Search expanded due to insufficient results",
            f"Current sample ({current_unique} postings) below target; retry {next_retry}/2 querying \"{next_query.what}\" in \"{next_query.where or plan.country_code.upper()}\".",
            "warning",
        )
        return {
            "retry_count": next_retry,
            "active_query": next_query,
            "current_stage": "broadening",
            "current_operation": f"Expanding search (Retry {next_retry} of 2): {next_query.what}...",
            "stages": stages,
            "activity_log": events,
            "updated_at": _utc_iso(),
        }

    async def analyze_market(self, state: ScoutGraphState) -> dict[str, Any]:
        req = state.get("clarified_request") or state["request"]
        postings = list(state.get("unique_postings") or [])
        retry_count = state.get("retry_count", 0)

        stages = _update_stages(
            list(state.get("stages") or build_initial_stages()),
            {
                "broadening": (
                    "completed" if retry_count > 0 else "skipped",
                    f"Expanded search {retry_count} time(s)" if retry_count > 0 else "Primary query yielded sufficient sample",
                ),
                "analyzing": ("in_progress", f"Analysing {len(postings)} unique postings across salary, skills, and demand"),
            },
        )

        llm_skill_annotations: dict[int, list[str]] = {}
        if len(postings) > 200:
            llm_skill_annotations = await self.llm_service.extract_skills_in_batches(postings, batch_size=50)

        skills = aggregate_skill_counts(postings, llm_annotations=llm_skill_annotations, top_n=15)
        salary_stats = compute_salary_stats(postings, req.currency)
        unique_employers_count, top_employers = compute_top_employers(postings, req.currency, limit=8)
        recency_distribution, recent_7d_pct = compute_recency_distribution(postings)
        outlook, outlook_rationale, outlook_evidence = determine_hiring_outlook(
            relevant_postings=len(postings),
            unique_employers=unique_employers_count,
            recent_7d_pct=recent_7d_pct,
        )
        overall_confidence, confidence_evidence = build_confidence_evidence(
            relevant_postings=len(postings),
            unique_employers=unique_employers_count,
            salary_stats=salary_stats,
        )

        limitations = list(state.get("limitations") or [])
        if salary_stats.predicted_excluded_count > 0:
            limitations.append(
                f"Excluded {salary_stats.predicted_excluded_count} postings with algorithmic/predicted salaries from observed compensation bands."
            )
        if salary_stats.fx_conversion_applied:
            limitations.append(
                f"Converted source salaries from {', '.join(salary_stats.source_currencies)} to {req.currency} using static reference FX rates."
            )
        if salary_stats.disclosed_count == 0 and postings:
            limitations.append("None of the retrieved postings disclosed explicit employer salary bands.")
        if len(postings) > 200:
            limitations.append("Processed postings in batches of 50 to extract skills cleanly within LLM context limits.")

        events = _prepend_event(
            list(state.get("activity_log") or []),
            "Market data analysis completed",
            f"Processed {len(postings)} postings ({unique_employers_count} employers, {salary_stats.disclosure_pct:.1f}% salary disclosure).",
            "info",
        )
        stages = _update_stages(
            stages,
            {
                "analyzing": ("completed", f"Analysed {len(postings)} postings ({overall_confidence} confidence)"),
                "generating": ("in_progress", "Generating structured market brief and hiring strategy"),
            },
        )
        return {
            "unique_employers_count": unique_employers_count,
            "salary_stats": salary_stats,
            "skills": skills,
            "top_employers": top_employers,
            "recency_distribution": recency_distribution,
            "recent_7d_pct": recent_7d_pct,
            "hiring_outlook": outlook,
            "hiring_outlook_rationale": outlook_rationale,
            "hiring_outlook_evidence": outlook_evidence,
            "overall_confidence": overall_confidence,
            "confidence_evidence": confidence_evidence,
            "limitations": limitations,
            "current_stage": "generating",
            "current_operation": "Synthesizing executive summary and market brief recommendations...",
            "stages": stages,
            "activity_log": events,
            "updated_at": _utc_iso(),
        }

    async def generate_brief(self, state: ScoutGraphState) -> dict[str, Any]:
        orig_req = state["request"]
        req = state.get("clarified_request") or orig_req
        postings = list(state.get("unique_postings") or [])
        salary_stats = state["salary_stats"]
        skills = state.get("skills") or []
        employers = state.get("top_employers") or []
        unique_employers_count = state.get("unique_employers_count", 0)
        recent_7d_pct = state.get("recent_7d_pct", 0.0)
        outlook = state.get("hiring_outlook", "Competitive")
        outlook_rationale = state.get("hiring_outlook_rationale", "")
        outlook_evidence = state.get("hiring_outlook_evidence", "")
        overall_confidence = state.get("overall_confidence", "Low")
        confidence_evidence = state.get("confidence_evidence") or []
        api_errors = list(state.get("api_errors") or [])
        limitations = list(state.get("limitations") or [])

        strategy_out = await self.llm_service.synthesize_strategy_brief(
            request=req,
            relevant_postings=len(postings),
            unique_employers=unique_employers_count,
            salary_stats=salary_stats,
            skills=skills,
            employers=employers,
            recent_7d_pct=recent_7d_pct,
            default_outlook=outlook,
            outlook_rationale=outlook_rationale,
            api_errors=api_errors,
        )

        report_id = f"rep_{uuid.uuid4().hex[:10]}"
        created_at = _utc_iso()

        strategy = StrategyRecommendations(
            executive_summary=strategy_out.executive_summary,
            recommended_job_title=strategy_out.recommended_job_title,
            recommended_salary_band=strategy_out.recommended_salary_band,
            top_skills_to_emphasize=[s.skill for s in skills[:5]],
            jd_priorities=strategy_out.jd_priorities,
            hiring_observations=strategy_out.hiring_observations,
            market_insights=strategy_out.market_insights,
            confidence=overall_confidence,
            confidence_reason=(
                f"Grounded in {len(postings)} relevant postings across {unique_employers_count} employers "
                f"and {salary_stats.disclosed_count} disclosed salary records."
            ),
        )

        run_notes = RunNotes(
            original_request=f"{orig_req.job_role}, {orig_req.location} ({orig_req.seniority})",
            clarified_request=f"{req.job_role}, {req.location} ({req.seniority}, {req.work_arrangement})",
            clarifications_applied=list(state.get("clarifications_applied") or []),
            search_queries_executed=list(state.get("queries_executed") or []),
            total_fetched=state.get("total_fetched", 0),
            duplicates_removed=state.get("duplicates_removed", 0),
            relevant_postings=len(postings),
            search_retries=state.get("retry_count", 0),
            data_source="Adzuna Jobs API",
            limitations=limitations,
            api_errors=api_errors,
        )

        brief = MarketBrief(
            report_id=report_id,
            thread_id=state["thread_id"],
            created_at=created_at,
            job_role=req.job_role,
            location=req.location,
            seniority=req.seniority,
            work_arrangement=req.work_arrangement,
            currency=req.currency,
            total_relevant_postings=len(postings),
            unique_employers_count=unique_employers_count,
            salary_stats=salary_stats,
            hiring_outlook=strategy_out.hiring_outlook,
            hiring_outlook_rationale=strategy_out.hiring_outlook_rationale,
            hiring_outlook_evidence=outlook_evidence,
            skills=skills,
            top_employers=employers,
            recency_distribution=list(state.get("recency_distribution") or []),
            recent_7d_pct=recent_7d_pct,
            strategy=strategy,
            confidence_evidence=confidence_evidence,
            overall_confidence=overall_confidence,
            run_notes=run_notes,
        )

        stages = _update_stages(
            list(state.get("stages") or build_initial_stages()),
            {
                "generating": ("completed", "Market brief compiled and validated"),
            },
        )
        events = _prepend_event(
            list(state.get("activity_log") or []),
            "Market brief generated",
            f"Completed intelligence report for {req.job_role} · {req.location} ({overall_confidence} confidence).",
            "success" if not api_errors else "warning",
        )
        return {
            "market_brief": brief,
            "report_id": report_id,
            "status": "completed",
            "current_stage": "completed",
            "current_operation": "Research workflow completed.",
            "stages": stages,
            "activity_log": events,
            "updated_at": created_at,
        }
