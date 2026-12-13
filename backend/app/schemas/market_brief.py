from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, Field

ConfidenceLevel = Literal["High", "Medium", "Low"]
HiringOutlookLabel = Literal["Favourable", "Competitive", "Hard to fill"]


class SalaryStats(BaseModel):
    currency: str
    period: Literal["annual"] = "annual"
    disclosed_count: int = 0
    total_postings: int = 0
    disclosure_pct: float = 0.0
    min_salary: Optional[float] = None
    p25_salary: Optional[float] = None
    median_salary: Optional[float] = None
    p75_salary: Optional[float] = None
    max_salary: Optional[float] = None
    confidence: ConfidenceLevel = "Low"
    confidence_reason: str = ""
    predicted_excluded_count: int = 0
    fx_conversion_applied: bool = False
    source_currencies: list[str] = Field(default_factory=list)


class SkillMetric(BaseModel):
    rank: int
    skill: str
    posting_count: int
    share_pct: float
    category: str


class EmployerMetric(BaseModel):
    company: str
    posting_count: int
    avg_disclosed_salary: Optional[float] = None
    currency: str


class RecencyBucket(BaseModel):
    label: str
    count: int
    share_pct: float


class ConfidenceEvidence(BaseModel):
    dimension: str
    level: ConfidenceLevel
    sample_size: int
    evidence_summary: str
    threshold_rule: str


class StrategyRecommendations(BaseModel):
    executive_summary: str
    recommended_job_title: str
    recommended_salary_band: str
    top_skills_to_emphasize: list[str] = Field(default_factory=list)
    jd_priorities: list[str] = Field(default_factory=list)
    hiring_observations: str
    market_insights: list[str] = Field(default_factory=list)
    confidence: ConfidenceLevel
    confidence_reason: str


class RunNotes(BaseModel):
    original_request: str
    clarified_request: str
    clarifications_applied: list[str] = Field(default_factory=list)
    search_queries_executed: list[str] = Field(default_factory=list)
    total_fetched: int = 0
    duplicates_removed: int = 0
    relevant_postings: int = 0
    search_retries: int = 0
    data_source: str = "Adzuna Jobs API"
    limitations: list[str] = Field(default_factory=list)
    api_errors: list[str] = Field(default_factory=list)


class MarketBrief(BaseModel):
    report_id: str
    thread_id: str
    created_at: str
    job_role: str
    location: str
    seniority: str
    work_arrangement: str
    currency: str
    total_relevant_postings: int
    unique_employers_count: int
    salary_stats: SalaryStats
    hiring_outlook: HiringOutlookLabel
    hiring_outlook_rationale: str
    hiring_outlook_evidence: str
    skills: list[SkillMetric] = Field(default_factory=list)
    top_employers: list[EmployerMetric] = Field(default_factory=list)
    recency_distribution: list[RecencyBucket] = Field(default_factory=list)
    recent_7d_pct: float = 0.0
    strategy: StrategyRecommendations
    confidence_evidence: list[ConfidenceEvidence] = Field(default_factory=list)
    overall_confidence: ConfidenceLevel
    run_notes: RunNotes


class MarketBriefSummary(BaseModel):
    report_id: str
    thread_id: str
    report_name: str
    job_role: str
    location: str
    seniority: str
    currency: str
    total_relevant_postings: int
    unique_employers_count: int
    median_salary: Optional[float] = None
    salary_disclosure_pct: float = 0.0
    hiring_outlook: HiringOutlookLabel
    overall_confidence: ConfidenceLevel
    created_at: str


class LLMStrategyOutput(BaseModel):
    executive_summary: str = Field(..., description="Concise 2-3 sentence executive summary grounded strictly in observed data.")
    hiring_outlook: HiringOutlookLabel
    hiring_outlook_rationale: str = Field(..., description="One-sentence market rationale grounded in posting count, employer spread, and recency.")
    recommended_job_title: str
    recommended_salary_band: str = Field(..., description="Recommended offer band aligned with observed P25-P75, or an explicit caveat if salary disclosure is low.")
    jd_priorities: list[str] = Field(..., min_length=2, max_length=5)
    hiring_observations: str
    market_insights: list[str] = Field(..., min_length=2, max_length=5)


class PostingSkillAnnotation(BaseModel):
    posting_index: int
    skills: list[str] = Field(default_factory=list)


class BatchSkillsExtraction(BaseModel):
    annotations: list[PostingSkillAnnotation] = Field(default_factory=list)


class WeeklyTrendPoint(BaseModel):
    label: str
    postings: int


class DashboardOverviewResponse(BaseModel):
    total_postings_analyzed: int
    markets_researched: int
    regions_count: int
    average_salary_disclosure_pct: float
    active_reports_count: int
    recent_reports: list[MarketBriefSummary] = Field(default_factory=list)
    demand_trend: list[WeeklyTrendPoint] = Field(default_factory=list)
    top_skills: list[SkillMetric] = Field(default_factory=list)
    recent_activity: list[dict] = Field(default_factory=list)


class LocationSkillComparisonRow(BaseModel):
    skill: str
    category: str
    location_shares: dict[str, float] = Field(default_factory=dict)


class SkillsIntelligenceResponse(BaseModel):
    total_postings_analyzed: int
    overall_confidence: ConfidenceLevel
    top_skills: list[SkillMetric] = Field(default_factory=list)
    category_shares: dict[str, float] = Field(default_factory=dict)
    locations: list[str] = Field(default_factory=list)
    location_comparison: list[LocationSkillComparisonRow] = Field(default_factory=list)
    available_roles: list[str] = Field(default_factory=list)
    available_locations: list[str] = Field(default_factory=list)
    available_seniorities: list[str] = Field(default_factory=list)


class LocationSalaryRow(BaseModel):
    location: str
    currency: str
    p25_salary: Optional[float] = None
    median_salary: Optional[float] = None
    p75_salary: Optional[float] = None
    disclosed_count: int = 0
    total_postings: int = 0


class SenioritySalaryRow(BaseModel):
    seniority: str
    currency: str
    p25_salary: Optional[float] = None
    median_salary: Optional[float] = None
    p75_salary: Optional[float] = None
    sample_reports: int = 0


class EmployerSalaryComparisonRow(BaseModel):
    company: str
    disclosed_roles: int
    median_salary: float
    vs_market_pct: Optional[float] = None
    currency: str


class SalaryInsightsResponse(BaseModel):
    currency: str
    overall_confidence: ConfidenceLevel
    low_data_warning: bool
    low_data_message: Optional[str] = None
    average_disclosure_pct: float
    total_disclosed_postings: int
    total_postings: int
    by_location: list[LocationSalaryRow] = Field(default_factory=list)
    by_seniority: list[SenioritySalaryRow] = Field(default_factory=list)
    by_employer: list[EmployerSalaryComparisonRow] = Field(default_factory=list)
    disclosure_by_report: list[dict] = Field(default_factory=list)
    available_roles: list[str] = Field(default_factory=list)
    available_locations: list[str] = Field(default_factory=list)
