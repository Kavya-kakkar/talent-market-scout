from __future__ import annotations

import asyncio
import re
from typing import Optional

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_openai import ChatOpenAI

from app.config import get_settings
from app.schemas.market_brief import (
    BatchSkillsExtraction,
    EmployerMetric,
    HiringOutlookLabel,
    LLMStrategyOutput,
    SalaryStats,
    SkillMetric,
)
from app.schemas.request import (
    ClarityAssessment,
    ClarityQuestion,
    ClarityQuestionOption,
    HiringRequest,
    NormalizedJobPosting,
    SearchPlan,
    SearchQueryVariant,
)
from app.tools.adzuna import infer_country_code

AMBIGUOUS_GENERIC_ROLES = {
    "engineer",
    "developer",
    "analyst",
    "manager",
    "consultant",
    "designer",
    "architect",
    "specialist",
    "lead",
    "associate",
    "intern",
    "tech",
    "it",
}

BROAD_REGION_LOCATIONS = {
    "texas",
    "california",
    "florida",
    "new york state",
    "india",
    "usa",
    "united states",
    "us",
    "uk",
    "united kingdom",
    "canada",
    "australia",
    "germany",
    "europe",
    "apac",
    "latam",
    "emea",
}


class LLMService:
    def __init__(self, model_name: Optional[str] = None, api_key: Optional[str] = None) -> None:
        settings = get_settings()
        self.api_key = (api_key if api_key is not None else settings.openai_api_key).strip()
        self.model_name = (model_name if model_name is not None else settings.openai_model).strip() or "gpt-4o-mini"

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key)

    def _build_client(self) -> ChatOpenAI:
        return ChatOpenAI(
            model=self.model_name,
            api_key=self.api_key,
            temperature=0,
            timeout=25,
            max_retries=2,
        )

    def _heuristic_clarity(self, request: HiringRequest) -> ClarityAssessment:
        role_clean = re.sub(r"\s+", " ", request.job_role.strip().lower())
        loc_clean = re.sub(r"\s+", " ", request.location.strip().lower())
        questions: list[ClarityQuestion] = []

        if role_clean in AMBIGUOUS_GENERIC_ROLES or len(role_clean.split()) == 1 and role_clean in AMBIGUOUS_GENERIC_ROLES:
            if "engineer" in role_clean:
                options = [
                    ClarityQuestionOption(label="Software Engineer", value="Software Engineer"),
                    ClarityQuestionOption(label="Civil Engineer", value="Civil Engineer"),
                    ClarityQuestionOption(label="Mechanical Engineer", value="Mechanical Engineer"),
                    ClarityQuestionOption(label="Electrical Engineer", value="Electrical Engineer"),
                    ClarityQuestionOption(label="Data Engineer", value="Data Engineer"),
                ]
            elif "developer" in role_clean:
                options = [
                    ClarityQuestionOption(label="Python Developer", value="Python Developer"),
                    ClarityQuestionOption(label="Full Stack Developer", value="Full Stack Developer"),
                    ClarityQuestionOption(label="Frontend Developer", value="Frontend Developer"),
                    ClarityQuestionOption(label="Backend Developer", value="Backend Developer"),
                ]
            else:
                options = [
                    ClarityQuestionOption(label="Data Analyst", value="Data Analyst"),
                    ClarityQuestionOption(label="Business Analyst", value="Business Analyst"),
                    ClarityQuestionOption(label="Product Manager", value="Product Manager"),
                    ClarityQuestionOption(label="Software Engineer", value="Software Engineer"),
                ]
            questions.append(
                ClarityQuestion(
                    id="clarify_role",
                    question=f"What specific type of {request.job_role.lower()} are you looking to hire?",
                    field_name="job_role",
                    required=True,
                    options=options,
                    allow_custom_input=True,
                )
            )

        if loc_clean in BROAD_REGION_LOCATIONS and request.work_arrangement != "Remote":
            if loc_clean == "texas":
                loc_options = [
                    ClarityQuestionOption(label="Austin, TX", value="Austin, TX"),
                    ClarityQuestionOption(label="Dallas, TX", value="Dallas, TX"),
                    ClarityQuestionOption(label="Houston, TX", value="Houston, TX"),
                    ClarityQuestionOption(label="San Antonio, TX", value="San Antonio, TX"),
                    ClarityQuestionOption(label="Remote across Texas", value="Texas (Remote)"),
                ]
            else:
                loc_options = [
                    ClarityQuestionOption(label="Major tech hub (specify)", value=f"{request.location}"),
                    ClarityQuestionOption(label="Remote nationwide", value=f"{request.location} (Remote)"),
                ]
            questions.append(
                ClarityQuestion(
                    id="clarify_location",
                    question=f"Which specific city or metro area in {request.location} should we target?",
                    field_name="location",
                    required=True,
                    options=loc_options,
                    allow_custom_input=True,
                )
            )

        if questions:
            return ClarityAssessment(
                is_clear=False,
                reason="The hiring brief uses a broad role title or state/country-wide location that needs narrowing before querying live job boards.",
                questions=questions,
            )
        return ClarityAssessment(
            is_clear=True,
            reason="Role specialization and target hiring location are clear enough to run market research immediately.",
            questions=[],
        )

    async def assess_request_clarity(self, request: HiringRequest) -> ClarityAssessment:
        heuristic = self._heuristic_clarity(request)
        if not self.is_configured:
            return heuristic
        try:
            llm = self._build_client().with_structured_output(ClarityAssessment, method="function_calling")
            system_msg = SystemMessage(
                content=(
                    "You are an expert technical recruiting research planner. Decide if a hiring request is clear enough "
                    "to search live job postings directly or requires brief clarification.\n"
                    "Rules:\n"
                    "- Mark is_clear=True if the job_role identifies a clear discipline (e.g. 'Data Analyst', 'Software Engineer', 'Backend Developer', 'Nurse') "
                    "AND the location names a specific city/metro (e.g. 'Bangalore', 'Bengaluru', 'Austin, TX', 'London') or explicitly specifies Remote.\n"
                    "- Mark is_clear=False ONLY when job_role is overly generic (e.g. just 'Engineer', 'Developer', 'Manager', 'Analyst') "
                    "OR location is just a large state/country without a target city (e.g. 'Texas', 'California', 'India', 'USA') and work_arrangement is not Remote.\n"
                    "- When is_clear=False, ask 1 to 3 concise, high-impact questions with practical multiple-choice options."
                )
            )
            human_msg = HumanMessage(
                content=(
                    f"Job role: {request.job_role}\n"
                    f"Location: {request.location}\n"
                    f"Seniority: {request.seniority}\n"
                    f"Work arrangement: {request.work_arrangement}\n"
                    f"Employment type: {request.employment_type}\n"
                    f"Additional requirements: {request.additional_requirements or 'None'}"
                )
            )
            assessment = await llm.ainvoke([system_msg, human_msg])
            if not assessment.is_clear and not assessment.questions:
                return heuristic
            return assessment
        except Exception:
            return heuristic

    def _heuristic_search_plan(self, request: HiringRequest) -> SearchPlan:
        country_code = infer_country_code(request.location, request.currency)
        clean_where = re.sub(r"\(.*?\)", "", request.location).strip()
        if request.work_arrangement == "Remote" and clean_where.lower() in {"remote", "anywhere"}:
            clean_where = ""
        primary_what = request.job_role.strip()
        if request.work_arrangement == "Remote" and "remote" not in primary_what.lower():
            primary_what = f"{primary_what} remote"

        city_only = clean_where.split(",")[0].strip() if "," in clean_where else clean_where
        country_name = {
            "in": "India",
            "us": "United States",
            "gb": "United Kingdom",
            "ca": "Canada",
            "au": "Australia",
            "de": "Germany",
            "sg": "Singapore",
        }.get(country_code, "")

        broadened: list[SearchQueryVariant] = [
            SearchQueryVariant(
                what=request.job_role.strip(),
                where=city_only,
                strategy_note="Removed arrangement modifiers and normalized city name to widen relevant matches.",
            ),
            SearchQueryVariant(
                what=request.job_role.split()[0] if len(request.job_role.split()) > 2 else request.job_role.strip(),
                where=country_name,
                strategy_note="Expanded geography to country-level market to capture sufficient comparative postings.",
            ),
        ]
        return SearchPlan(
            country_code=country_code,
            primary_query=SearchQueryVariant(
                what=primary_what,
                where=city_only,
                strategy_note="Primary exact role and target metro query.",
            ),
            broadened_queries=broadened,
        )

    async def generate_search_plan(self, request: HiringRequest) -> SearchPlan:
        fallback = self._heuristic_search_plan(request)
        if not self.is_configured:
            return fallback
        try:
            llm = self._build_client().with_structured_output(SearchPlan, method="function_calling")
            system_msg = SystemMessage(
                content=(
                    "You translate a hiring brief into an Adzuna Jobs API search plan.\n"
                    "Return:\n"
                    "- country_code: valid Adzuna 2-letter code (in, us, gb, au, ca, de, fr, sg, nl, br, za, nz, pl, it, es, at, be, ch, mx).\n"
                    "- primary_query: concise 'what' job title keywords (no Boolean operators needed) and clean 'where' city/region.\n"
                    "- broadened_queries: 2 fallback query variants (1: broader role phrasing or metro area; 2: broader regional/national query) used only if primary returns too few listings."
                )
            )
            human_msg = HumanMessage(
                content=(
                    f"Job role: {request.job_role}\n"
                    f"Location: {request.location}\n"
                    f"Seniority: {request.seniority}\n"
                    f"Work arrangement: {request.work_arrangement}\n"
                    f"Currency: {request.currency}\n"
                    f"Additional requirements: {request.additional_requirements or 'None'}"
                )
            )
            plan = await llm.ainvoke([system_msg, human_msg])
            if not plan.broadened_queries:
                plan.broadened_queries = fallback.broadened_queries
            return plan
        except Exception:
            return fallback

    async def extract_skills_in_batches(
        self,
        postings: list[NormalizedJobPosting],
        batch_size: int = 50,
    ) -> dict[int, list[str]]:
        if not self.is_configured or not postings:
            return {}
        llm = self._build_client().with_structured_output(BatchSkillsExtraction, method="function_calling")
        semaphore = asyncio.Semaphore(4)
        merged: dict[int, list[str]] = {}

        async def process_chunk(start_idx: int, chunk: list[NormalizedJobPosting]) -> list[tuple[int, list[str]]]:
            lines = [
                f"[{start_idx + offset}] {p.title} :: {p.description[:320].replace(chr(10), ' ')}"
                for offset, p in enumerate(chunk)
            ]
            prompt_text = "\n".join(lines)
            async with semaphore:
                try:
                    response = await llm.ainvoke(
                        [
                            SystemMessage(
                                content=(
                                    "Extract standardized technical and domain skills explicitly mentioned in each job snippet. "
                                    "Return each posting_index with a short list of canonical skill names (e.g., Python, SQL, PostgreSQL, AWS, Power BI)."
                                )
                            ),
                            HumanMessage(content=prompt_text),
                        ]
                    )
                    return [(item.posting_index, item.skills) for item in response.annotations]
                except Exception:
                    return []

        tasks = [
            process_chunk(start_idx, postings[start_idx : start_idx + batch_size])
            for start_idx in range(0, len(postings), batch_size)
        ]
        chunk_results = await asyncio.gather(*tasks)
        for pairs in chunk_results:
            for posting_idx, skills in pairs:
                if 0 <= posting_idx < len(postings):
                    existing = merged.setdefault(posting_idx, [])
                    existing.extend(skills)
        return merged

    def _fallback_strategy(
        self,
        request: HiringRequest,
        relevant_postings: int,
        unique_employers: int,
        salary_stats: SalaryStats,
        skills: list[SkillMetric],
        employers: list[EmployerMetric],
        default_outlook: HiringOutlookLabel,
        outlook_rationale: str,
        api_errors: list[str],
    ) -> LLMStrategyOutput:
        top_skills_text = ", ".join(s.skill for s in skills[:5]) if skills else "Core domain skills"
        if salary_stats.p25_salary and salary_stats.p75_salary:
            band = f"{salary_stats.currency} {salary_stats.p25_salary:,.0f} - {salary_stats.p75_salary:,.0f} / yr"
        elif salary_stats.median_salary:
            band = f"Around {salary_stats.currency} {salary_stats.median_salary:,.0f} / yr (limited range data)"
        else:
            band = f"Undisclosed in current sample ({salary_stats.currency})"

        if relevant_postings == 0:
            summary = (
                f"No verified active postings were retrieved for {request.job_role} in {request.location}. "
                + (f"API issue encountered: {api_errors[0]}" if api_errors else "Broaden role or location criteria and retry.")
            )
            insights = [
                "Zero deduplicated postings were returned by the search provider for the configured query.",
                "Verify API credentials or broaden the geographic and title criteria before finalizing hiring budgets.",
            ]
        else:
            summary = (
                f"Analyzed {relevant_postings} deduplicated {request.job_role} postings across {unique_employers} employers in {request.location}. "
                f"Market conditions are {default_outlook.lower()}, with top demand centered on {top_skills_text}."
            )
            insights = [
                f"{salary_stats.disclosure_pct:.1f}% of analyzed postings disclosed compensation ({salary_stats.disclosed_count} of {relevant_postings}).",
                (
                    f"Top hiring activity comes from {', '.join(e.company for e in employers[:3])}."
                    if employers
                    else "Hiring demand is distributed across multiple employers without single-company concentration."
                ),
            ]

        return LLMStrategyOutput(
            executive_summary=summary,
            hiring_outlook=default_outlook,
            hiring_outlook_rationale=outlook_rationale,
            recommended_job_title=f"{request.job_role} ({request.seniority})" if request.seniority else request.job_role,
            recommended_salary_band=band,
            jd_priorities=[
                f"Highlight required proficiency in {top_skills_text} early in the job summary.",
                (
                    "Publish an explicit compensation range upfront to stay competitive with disclosing employers."
                    if salary_stats.disclosure_pct >= 30.0
                    else "Clarify compensation structure and total rewards during recruiter outreach given low public salary disclosure."
                ),
            ],
            hiring_observations=(
                f"Sample evidence covers {relevant_postings} postings across {unique_employers} employers; "
                f"salary confidence is {salary_stats.confidence}."
            ),
            market_insights=insights,
        )

    async def synthesize_strategy_brief(
        self,
        request: HiringRequest,
        relevant_postings: int,
        unique_employers: int,
        salary_stats: SalaryStats,
        skills: list[SkillMetric],
        employers: list[EmployerMetric],
        recent_7d_pct: float,
        default_outlook: HiringOutlookLabel,
        outlook_rationale: str,
        api_errors: list[str],
    ) -> LLMStrategyOutput:
        fallback = self._fallback_strategy(
            request=request,
            relevant_postings=relevant_postings,
            unique_employers=unique_employers,
            salary_stats=salary_stats,
            skills=skills,
            employers=employers,
            default_outlook=default_outlook,
            outlook_rationale=outlook_rationale,
            api_errors=api_errors,
        )
        if not self.is_configured or relevant_postings == 0:
            return fallback

        try:
            llm = self._build_client().with_structured_output(LLMStrategyOutput, method="function_calling")
            skills_lines = ", ".join(f"{s.skill} ({s.posting_count}/{relevant_postings}, {s.share_pct}%)" for s in skills[:10])
            employers_lines = ", ".join(f"{e.company} ({e.posting_count})" for e in employers[:6])
            salary_summary = (
                f"Disclosed {salary_stats.disclosed_count}/{relevant_postings} ({salary_stats.disclosure_pct}%), "
                f"Currency={salary_stats.currency}, Min={salary_stats.min_salary}, P25={salary_stats.p25_salary}, "
                f"Median={salary_stats.median_salary}, P75={salary_stats.p75_salary}, Max={salary_stats.max_salary}, "
                f"Confidence={salary_stats.confidence}"
            )
            prompt = (
                f"Role: {request.job_role}\n"
                f"Location: {request.location}\n"
                f"Seniority: {request.seniority}\n"
                f"Work Arrangement: {request.work_arrangement}\n"
                f"Additional Requirements: {request.additional_requirements or 'None'}\n"
                f"Relevant Postings: {relevant_postings}\n"
                f"Unique Employers: {unique_employers}\n"
                f"Recent 7d Share: {recent_7d_pct}%\n"
                f"Baseline Hiring Outlook: {default_outlook} ({outlook_rationale})\n"
                f"Salary Stats: {salary_summary}\n"
                f"Top Skills: {skills_lines or 'None extracted'}\n"
                f"Top Employers: {employers_lines or 'None listed'}\n"
            )
            result = await llm.ainvoke(
                [
                    SystemMessage(
                        content=(
                            "You are a talent market intelligence strategist. Write a crisp, evidence-grounded hiring brief strictly "
                            "from the provided verified metrics. Never invent numbers, companies, or salaries not present in the input."
                        )
                    ),
                    HumanMessage(content=prompt),
                ]
            )
            return result
        except Exception:
            return fallback
