from __future__ import annotations

import asyncio
import uuid
from datetime import datetime, timezone
from typing import Any, AsyncGenerator, Optional

from langgraph.checkpoint.memory import MemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.types import Command

from app.graph.nodes import GraphNodes, build_initial_stages
from app.graph.routing import route_after_clarity, route_after_deduplication
from app.graph.state import ScoutGraphState
from app.schemas.request import (
    ActivityEvent,
    ClarificationPayload,
    HiringRequest,
    ResearchRunStatus,
    ResearchTelemetry,
)
from app.services.llm import LLMService
from app.services.store import ReportStore
from app.tools.adzuna import AdzunaClient


def _utc_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def build_scout_graph(
    adzuna_client: AdzunaClient,
    llm_service: LLMService,
    checkpointer: Optional[MemorySaver] = None,
):
    nodes = GraphNodes(adzuna_client=adzuna_client, llm_service=llm_service)
    builder = StateGraph(ScoutGraphState)

    builder.add_node("intake_request", nodes.intake_request)
    builder.add_node("validate_clarity", nodes.validate_clarity)
    builder.add_node("clarify_request", nodes.clarify_request)
    builder.add_node("plan_search", nodes.plan_search)
    builder.add_node("fetch_jobs", nodes.fetch_jobs)
    builder.add_node("deduplicate_jobs", nodes.deduplicate_jobs)
    builder.add_node("broaden_search", nodes.broaden_search)
    builder.add_node("analyze_market", nodes.analyze_market)
    builder.add_node("generate_brief", nodes.generate_brief)

    builder.add_edge(START, "intake_request")
    builder.add_edge("intake_request", "validate_clarity")
    builder.add_conditional_edges(
        "validate_clarity",
        route_after_clarity,
        {
            "clarify_request": "clarify_request",
            "plan_search": "plan_search",
        },
    )
    builder.add_edge("clarify_request", "plan_search")
    builder.add_edge("plan_search", "fetch_jobs")
    builder.add_edge("fetch_jobs", "deduplicate_jobs")
    builder.add_conditional_edges(
        "deduplicate_jobs",
        route_after_deduplication,
        {
            "broaden_search": "broaden_search",
            "analyze_market": "analyze_market",
        },
    )
    builder.add_edge("broaden_search", "fetch_jobs")
    builder.add_edge("analyze_market", "generate_brief")
    builder.add_edge("generate_brief", END)

    memory = checkpointer if checkpointer is not None else MemorySaver()
    return builder.compile(checkpointer=memory)


class ResearchRunner:
    def __init__(
        self,
        adzuna_client: Optional[AdzunaClient] = None,
        llm_service: Optional[LLMService] = None,
        report_store: Optional[ReportStore] = None,
    ) -> None:
        self.adzuna_client = adzuna_client or AdzunaClient()
        self.llm_service = llm_service or LLMService()
        self.report_store = report_store or ReportStore()
        self.checkpointer = MemorySaver()
        self.graph = build_scout_graph(
            adzuna_client=self.adzuna_client,
            llm_service=self.llm_service,
            checkpointer=self.checkpointer,
        )
        self._tasks: dict[str, asyncio.Task[None]] = {}
        self._subscribers: dict[str, list[asyncio.Queue[ResearchRunStatus]]] = {}
        self._await_first_transition: dict[str, asyncio.Event] = {}

    def _build_run_status(
        self,
        thread_id: str,
        state: dict[str, Any],
        clarification: Optional[ClarificationPayload] = None,
    ) -> ResearchRunStatus:
        req = state.get("request")
        clarified_req = state.get("clarified_request")
        telemetry = ResearchTelemetry(
            total_fetched=state.get("total_fetched", 0),
            relevant_postings=len(state.get("unique_postings") or []),
            duplicates_removed=state.get("duplicates_removed", 0),
            search_attempt=min(3, state.get("retry_count", 0) + 1) if state.get("queries_executed") else 0,
            max_attempts=3,
            clarification_status=state.get("clarification_status", "not_needed"),
            data_source="Adzuna Jobs API",
        )
        return ResearchRunStatus(
            thread_id=thread_id,
            status=state.get("status", "running"),
            current_stage=state.get("current_stage", "understanding"),
            current_operation=state.get("current_operation", "Initializing research workflow..."),
            request=req,
            clarified_request=clarified_req,
            telemetry=telemetry,
            stages=list(state.get("stages") or build_initial_stages()),
            activity_log=list(state.get("activity_log") or []),
            clarification=clarification,
            report_id=state.get("report_id"),
            error=state.get("error"),
            created_at=state.get("created_at") or _utc_iso(),
            updated_at=state.get("updated_at") or _utc_iso(),
        )

    def _publish(self, run: ResearchRunStatus, persist: bool = False) -> None:
        self.report_store.save_run(run, persist=persist)
        for queue in list(self._subscribers.get(run.thread_id, [])):
            queue.put_nowait(run)

    async def _execute_stream(self, thread_id: str, graph_input: Any) -> None:
        config = {"configurable": {"thread_id": thread_id}}
        ready_event = self._await_first_transition.get(thread_id)
        try:
            async for chunk in self.graph.astream(graph_input, config=config, stream_mode="updates"):
                snapshot = await self.graph.aget_state(config)
                values = dict(snapshot.values)
                interrupt_payload: Optional[ClarificationPayload] = None

                if "__interrupt__" in chunk and chunk["__interrupt__"]:
                    raw_interrupt = chunk["__interrupt__"][0]
                    val = getattr(raw_interrupt, "value", raw_interrupt)
                    interrupt_payload = ClarificationPayload.model_validate(val)
                elif snapshot.tasks:
                    for task in snapshot.tasks:
                        if getattr(task, "interrupts", None):
                            val = task.interrupts[0].value
                            interrupt_payload = ClarificationPayload.model_validate(val)
                            break

                if interrupt_payload is not None:
                    values["status"] = "awaiting_clarification"
                    values["clarification_status"] = "awaiting_input"
                    values["current_operation"] = "Paused for human clarification on role or location details."

                run = self._build_run_status(thread_id, values, clarification=interrupt_payload)
                is_terminal = run.status in {"completed", "failed"} or interrupt_payload is not None
                if run.status == "completed" and values.get("market_brief") is not None:
                    self.report_store.save_report(values["market_brief"])
                self._publish(run, persist=is_terminal)

                if ready_event and not ready_event.is_set():
                    if is_terminal or ("validate_clarity" in chunk and values.get("clarification_status") != "awaiting_input"):
                        ready_event.set()
        except Exception as exc:
            existing = self.report_store.get_run(thread_id)
            if existing is not None:
                failed_run = existing.model_copy(
                    update={
                        "status": "failed",
                        "current_operation": "Workflow execution failed.",
                        "error": str(exc),
                        "activity_log": [
                            ActivityEvent(
                                timestamp=datetime.now().strftime("%H:%M:%S"),
                                title="Workflow execution error",
                                detail=str(exc),
                                level="error",
                            ),
                            *existing.activity_log,
                        ],
                        "updated_at": _utc_iso(),
                    }
                )
                self._publish(failed_run, persist=True)
        finally:
            if ready_event and not ready_event.is_set():
                ready_event.set()

    async def start_research(
        self,
        request: HiringRequest,
        wait_for_completion: bool = False,
    ) -> ResearchRunStatus:
        thread_id = f"thr_{uuid.uuid4().hex[:12]}"
        now = _utc_iso()
        initial_state: ScoutGraphState = {
            "thread_id": thread_id,
            "created_at": now,
            "updated_at": now,
            "status": "running",
            "current_stage": "understanding",
            "current_operation": "Understanding hiring requirements...",
            "request": request,
            "clarified_request": request,
            "stages": build_initial_stages(),
            "activity_log": [],
        }
        initial_run = self._build_run_status(thread_id, dict(initial_state))
        self.report_store.save_run(initial_run, persist=False)

        ready_event = asyncio.Event()
        self._await_first_transition[thread_id] = ready_event
        task = asyncio.create_task(self._execute_stream(thread_id, initial_state))
        self._tasks[thread_id] = task

        if wait_for_completion:
            await task
        else:
            try:
                await asyncio.wait_for(ready_event.wait(), timeout=15.0)
            except asyncio.TimeoutError:
                pass
        return self.report_store.get_run(thread_id) or initial_run

    async def resume_research(
        self,
        thread_id: str,
        answers: dict[str, str],
        wait_for_completion: bool = False,
    ) -> Optional[ResearchRunStatus]:
        existing = self.report_store.get_run(thread_id)
        if existing is None:
            return None
        if existing.status != "awaiting_clarification":
            return existing

        resuming_run = existing.model_copy(
            update={
                "status": "running",
                "current_stage": "planning",
                "current_operation": "Resuming LangGraph execution with your clarification answers...",
                "clarification": None,
                "updated_at": _utc_iso(),
            }
        )
        self._publish(resuming_run, persist=False)

        ready_event = asyncio.Event()
        self._await_first_transition[thread_id] = ready_event
        task = asyncio.create_task(self._execute_stream(thread_id, Command(resume=answers)))
        self._tasks[thread_id] = task

        if wait_for_completion:
            await task
        else:
            await asyncio.sleep(0.05)
        return self.report_store.get_run(thread_id) or resuming_run

    async def subscribe(self, thread_id: str) -> AsyncGenerator[ResearchRunStatus, None]:
        queue: asyncio.Queue[ResearchRunStatus] = asyncio.Queue()
        self._subscribers.setdefault(thread_id, []).append(queue)
        try:
            current = self.report_store.get_run(thread_id)
            if current is not None:
                yield current
                if current.status in {"completed", "failed", "awaiting_clarification"}:
                    return
            while True:
                update = await queue.get()
                yield update
                if update.status in {"completed", "failed", "awaiting_clarification"}:
                    return
        finally:
            subs = self._subscribers.get(thread_id, [])
            if queue in subs:
                subs.remove(queue)
