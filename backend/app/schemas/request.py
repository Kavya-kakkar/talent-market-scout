from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator


class HiringRequest(BaseModel):
    job_role: str = Field(..., min_length=2, max_length=120)
    location: str = Field(..., min_length=2, max_length=120)
    seniority: str = Field(default="Mid-Level", max_length=60)
    work_arrangement: Literal["Any", "Remote", "Hybrid", "On-site"] = "Any"
    employment_type: Literal["Full-time", "Contract", "Part-time", "Any"] = "Full-time"
    currency: Literal["INR", "USD", "GBP", "EUR", "AUD", "CAD", "SGD"] = "INR"
    target_postings: int = Field(default=100, ge=10, le=500)
    additional_requirements: str = Field(default="", max_length=1000)

    @field_validator("job_role", "location", "seniority", "additional_requirements", mode="before")
    @classmethod
    def strip_text(cls, value: object) -> str:
        if value is None:
            return ""
        return str(value).strip()


class ClarityQuestionOption(BaseModel):
    label: str = Field(..., min_length=1, max_length=100)
    value: str = Field(..., min_length=1, max_length=100)


class ClarityQuestion(BaseModel):
    id: str = Field(..., min_length=1, max_length=64)
    question: str = Field(..., min_length=5, max_length=300)
    field_name: Literal["job_role", "location", "seniority", "work_arrangement", "additional_requirements"]
    required: bool = True
    options: list[ClarityQuestionOption] = Field(default_factory=list)
    allow_custom_input: bool = True


class ClarityAssessment(BaseModel):
    is_clear: bool = Field(
        ...,
        description="True only when both job role specialization and target city/metro or remote scope are sufficiently specific for a job market search.",
    )
    reason: str = Field(..., description="Brief explanation of why clarification is or is not needed.")
    questions: list[ClarityQuestion] = Field(
        default_factory=list,
        description="1 to 3 targeted clarification questions when is_clear is False.",
    )


class SearchQueryVariant(BaseModel):
    what: str = Field(..., min_length=1, max_length=150)
    where: str = Field(default="", max_length=120)
    strategy_note: str = Field(..., max_length=200)


class SearchPlan(BaseModel):
    country_code: Literal[
        "in", "us", "gb", "au", "ca", "de", "fr", "sg", "nl", "br", "za", "nz", "pl", "it", "es", "at", "be", "ch", "mx"
    ] = Field(..., description="Two-letter Adzuna country code inferred from hiring location.")
    primary_query: SearchQueryVariant
    broadened_queries: list[SearchQueryVariant] = Field(
        default_factory=list,
        description="Up to 2 progressively broader query variants used if primary search yields insufficient postings.",
    )


class ClarificationPayload(BaseModel):
    thread_id: str
    original_request: str
    reason: str
    questions: list[ClarityQuestion]


class ResumeResearchRequest(BaseModel):
    answers: dict[str, str] = Field(..., min_length=1)


class WorkflowStage(BaseModel):
    key: str
    label: str
    description: str
    status: Literal["pending", "in_progress", "completed", "skipped", "failed"]


class ActivityEvent(BaseModel):
    timestamp: str
    title: str
    detail: str
    level: Literal["info", "success", "warning", "error"] = "info"


class ResearchTelemetry(BaseModel):
    total_fetched: int = 0
    relevant_postings: int = 0
    duplicates_removed: int = 0
    search_attempt: int = 0
    max_attempts: int = 3
    clarification_status: Literal["not_needed", "awaiting_input", "resolved"] = "not_needed"
    data_source: str = "Adzuna Jobs API"


class ResearchRunStatus(BaseModel):
    thread_id: str
    status: Literal["running", "awaiting_clarification", "completed", "failed"]
    current_stage: str
    current_operation: str
    request: HiringRequest
    clarified_request: Optional[HiringRequest] = None
    telemetry: ResearchTelemetry
    stages: list[WorkflowStage]
    activity_log: list[ActivityEvent]
    clarification: Optional[ClarificationPayload] = None
    report_id: Optional[str] = None
    error: Optional[str] = None
    created_at: str
    updated_at: str


class ResearchStartResponse(BaseModel):
    thread_id: str
    status: Literal["running", "awaiting_clarification", "completed", "failed"]
    clarification: Optional[ClarificationPayload] = None
    report_id: Optional[str] = None
    run: ResearchRunStatus


class NormalizedJobPosting(BaseModel):
    external_id: str
    title: str
    company: str
    location: str
    description: str
    created: Optional[str] = None
    redirect_url: Optional[str] = None
    category: Optional[str] = None
    contract_type: Optional[str] = None
    contract_time: Optional[str] = None
    salary_min: Optional[float] = None
    salary_max: Optional[float] = None
    salary_is_predicted: bool = False
    source_currency: str = "USD"
    source_country: str = "us"
