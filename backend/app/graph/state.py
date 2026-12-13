from __future__ import annotations

from typing import Any, Optional, TypedDict

from app.schemas.market_brief import (
    ConfidenceEvidence,
    ConfidenceLevel,
    EmployerMetric,
    HiringOutlookLabel,
    LLMStrategyOutput,
    MarketBrief,
    RecencyBucket,
    SalaryStats,
    SkillMetric,
)
from app.schemas.request import (
    ActivityEvent,
    ClarityAssessment,
    HiringRequest,
    NormalizedJobPosting,
    SearchPlan,
    SearchQueryVariant,
    WorkflowStage,
)


class ScoutGraphState(TypedDict, total=False):
    thread_id: str
    created_at: str
    updated_at: str
    status: str
    current_stage: str
    current_operation: str
    request: HiringRequest
    clarified_request: HiringRequest
    clarity_assessment: ClarityAssessment
    clarifications_applied: list[str]
    clarification_status: str
    search_plan: SearchPlan
    active_query: SearchQueryVariant
    retry_count: int
    seen_query_keys: list[tuple[str, str, str, int]]
    queries_executed: list[str]
    raw_postings: list[NormalizedJobPosting]
    unique_postings: list[NormalizedJobPosting]
    total_fetched: int
    duplicates_removed: int
    fatal_api_error: bool
    api_errors: list[str]
    limitations: list[str]
    unique_employers_count: int
    salary_stats: SalaryStats
    skills: list[SkillMetric]
    top_employers: list[EmployerMetric]
    recency_distribution: list[RecencyBucket]
    recent_7d_pct: float
    hiring_outlook: HiringOutlookLabel
    hiring_outlook_rationale: str
    hiring_outlook_evidence: str
    overall_confidence: ConfidenceLevel
    confidence_evidence: list[ConfidenceEvidence]
    strategy_output: LLMStrategyOutput
    market_brief: MarketBrief
    report_id: str
    stages: list[WorkflowStage]
    activity_log: list[ActivityEvent]
    error: Optional[str]
    extra: dict[str, Any]
