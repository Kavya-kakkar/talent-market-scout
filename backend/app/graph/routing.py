from __future__ import annotations

from app.graph.state import ScoutGraphState


def route_after_clarity(state: ScoutGraphState) -> str:
    assessment = state.get("clarity_assessment")
    clarification_status = state.get("clarification_status", "not_needed")
    if assessment and not assessment.is_clear and clarification_status != "resolved":
        return "clarify_request"
    return "plan_search"


def route_after_deduplication(state: ScoutGraphState) -> str:
    if state.get("fatal_api_error", False):
        return "analyze_market"
    retry_count = state.get("retry_count", 0)
    if retry_count >= 2:
        return "analyze_market"

    unique_postings = state.get("unique_postings") or []
    request = state.get("clarified_request") or state.get("request")
    target = request.target_postings if request else 100
    min_required = min(30, max(15, target // 3))
    plan = state.get("search_plan")
    broadened = plan.broadened_queries if plan else []
    if len(unique_postings) < min_required and retry_count < len(broadened):
        return "broaden_search"
    return "analyze_market"
