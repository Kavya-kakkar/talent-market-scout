from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.schemas.request import HiringRequest, NormalizedJobPosting
from app.services.analysis import (
    build_confidence_evidence,
    compute_salary_stats,
    compute_top_employers,
    deduplicate_postings,
)
from app.services.skills import aggregate_skill_counts, normalize_skill_name


def _make_posting(
    idx: int,
    title: str = "Data Analyst",
    company: str = "Acme Corp",
    location: str = "Bengaluru",
    description: str = "Looking for SQL and Python skills.",
    salary_min: float | None = None,
    salary_max: float | None = None,
    predicted: bool = False,
    url: str | None = None,
) -> NormalizedJobPosting:
    return NormalizedJobPosting(
        external_id=str(idx),
        title=title,
        company=company,
        location=location,
        description=description,
        created="2026-12-10T10:00:00Z",
        redirect_url=url or f"https://jobs.example.com/post/{idx}",
        salary_min=salary_min,
        salary_max=salary_max,
        salary_is_predicted=predicted,
        source_currency="INR",
        source_country="in",
    )


def test_skill_normalization_and_once_per_posting_rule() -> None:
    assert normalize_skill_name("Postgres")[0] == "PostgreSQL"
    assert normalize_skill_name("PostgreSQL")[0] == "PostgreSQL"
    assert normalize_skill_name("powerbi")[0] == "Power BI"
    assert normalize_skill_name("k8s")[0] == "Kubernetes"

    postings = [
        _make_posting(
            1,
            description="Postgres, PostgreSQL, psql, SQL, Python, Python, Python, PowerBI.",
        ),
        _make_posting(
            2,
            description="Experience with PostgreSQL and SQL required.",
        ),
    ]
    metrics = aggregate_skill_counts(postings)
    counts = {m.skill: m.posting_count for m in metrics}
    assert counts["PostgreSQL"] == 2
    assert counts["Python"] == 1
    assert counts["SQL"] == 2
    assert counts["Power BI"] == 1


def test_deduplication_removes_id_url_and_agency_crossposts() -> None:
    req = HiringRequest(job_role="Data Analyst", location="Bengaluru")
    postings = [
        _make_posting(1, company="Razorpay", url="https://adzuna.in/land/ad/1?se=abc"),
        _make_posting(1, company="Razorpay", url="https://adzuna.in/land/ad/1?se=xyz"),
        _make_posting(2, company="Razorpay", url="https://adzuna.in/land/ad/1?utm=123"),
        _make_posting(
            3,
            company="Razorpay",
            location="Bengaluru, Karnataka",
            description="Looking for SQL and Python skills.",
        ),
        _make_posting(4, company="Swiggy", location="Bengaluru", description="Tableau and Excel role."),
    ]
    unique, removed = deduplicate_postings(postings, req)
    assert len(unique) == 2
    assert removed == 3


def test_salary_stats_excludes_predicted_and_handles_missing() -> None:
    postings = [
        _make_posting(1, salary_min=600000, salary_max=800000),
        _make_posting(2, salary_min=800000, salary_max=1000000),
        _make_posting(3, salary_min=1000000, salary_max=1200000),
        _make_posting(4, salary_min=900000, salary_max=950000, predicted=True),
        _make_posting(5, salary_min=None, salary_max=None),
    ]
    stats = compute_salary_stats(postings, "INR")
    assert stats.total_postings == 5
    assert stats.disclosed_count == 3
    assert stats.predicted_excluded_count == 1
    assert stats.disclosure_pct == 60.0
    assert stats.min_salary == 700000.0
    assert stats.median_salary == 900000.0
    assert stats.max_salary == 1100000.0
    assert stats.confidence == "Low"

    empty_stats = compute_salary_stats([_make_posting(10)], "INR")
    assert empty_stats.disclosed_count == 0
    assert empty_stats.median_salary is None
    assert empty_stats.confidence == "Low"


def test_confidence_thresholds_high_and_employers() -> None:
    postings = [
        _make_posting(
            i,
            company=f"Company {i % 20}",
            salary_min=700000 + (i * 5000),
            salary_max=900000 + (i * 5000),
        )
        for i in range(60)
    ]
    salary_stats = compute_salary_stats(postings, "INR")
    unique_emp, top_emps = compute_top_employers(postings, "INR")
    overall, evidence = build_confidence_evidence(len(postings), unique_emp, salary_stats)
    assert unique_emp == 20
    assert len(top_emps) == 8
    assert salary_stats.confidence == "High"
    assert overall == "High"
    assert all(e.level == "High" for e in evidence)
