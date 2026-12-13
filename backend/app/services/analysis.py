from __future__ import annotations

import hashlib
import re
from datetime import datetime, timezone
from typing import Optional
from urllib.parse import urlparse

import pandas as pd

from app.schemas.market_brief import (
    ConfidenceEvidence,
    ConfidenceLevel,
    EmployerMetric,
    HiringOutlookLabel,
    RecencyBucket,
    SalaryStats,
)
from app.schemas.request import HiringRequest, NormalizedJobPosting

FX_RATES_TO_USD: dict[str, float] = {
    "USD": 1.0,
    "INR": 1.0 / 84.5,
    "GBP": 1.27,
    "EUR": 1.08,
    "AUD": 0.65,
    "CAD": 0.72,
    "SGD": 0.74,
    "CHF": 1.13,
    "BRL": 0.17,
    "ZAR": 0.055,
    "NZD": 0.59,
    "PLN": 0.25,
    "MXN": 0.05,
}


def convert_currency(amount: float, source_currency: str, target_currency: str) -> float:
    src = (source_currency or "USD").upper()
    dst = (target_currency or "USD").upper()
    if src == dst:
        return amount
    src_rate = FX_RATES_TO_USD.get(src)
    dst_rate = FX_RATES_TO_USD.get(dst)
    if not src_rate or not dst_rate:
        return amount
    usd_value = amount * src_rate
    return usd_value / dst_rate


def normalize_annual_salary(amount: float, source_currency: str) -> float:
    cur = (source_currency or "USD").upper()
    if cur in {"USD", "GBP", "EUR", "AUD", "CAD", "SGD", "CHF", "NZD"}:
        if amount <= 250:
            return amount * 2080.0
        if amount <= 1200:
            return amount * 260.0
    elif cur == "INR":
        if amount <= 3000:
            return amount * 2080.0
    return amount


def _slugify(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (value or "").lower()).strip()


def _normalize_url_key(url: Optional[str]) -> Optional[str]:
    if not url:
        return None
    parsed = urlparse(url.strip())
    if not parsed.netloc:
        return None
    return f"{parsed.netloc.lower()}{parsed.path.rstrip('/').lower()}"


def _is_relevant_posting(posting: NormalizedJobPosting, request: HiringRequest) -> bool:
    role_tokens = [tok for tok in _slugify(request.job_role).split() if len(tok) > 2 and tok not in {"and", "for", "the", "with", "senior", "junior", "mid", "level", "lead"}]
    if not role_tokens:
        return True
    haystack = _slugify(f"{posting.title} {posting.category or ''}")
    desc_prefix = _slugify(posting.description[:240])
    if any(tok in haystack for tok in role_tokens):
        return True
    if sum(1 for tok in role_tokens if tok in desc_prefix) >= max(1, len(role_tokens) // 2):
        return True
    return False


def deduplicate_postings(
    postings: list[NormalizedJobPosting],
    request: Optional[HiringRequest] = None,
) -> tuple[list[NormalizedJobPosting], int]:
    seen_ids: set[str] = set()
    seen_urls: set[str] = set()
    seen_signatures: set[str] = set()
    seen_content_hashes: set[str] = set()
    unique: list[NormalizedJobPosting] = []
    duplicates_removed = 0

    for posting in postings:
        ext_id = posting.external_id.strip()
        if ext_id and ext_id in seen_ids:
            duplicates_removed += 1
            continue

        url_key = _normalize_url_key(posting.redirect_url)
        if url_key and url_key in seen_urls:
            duplicates_removed += 1
            continue

        title_slug = _slugify(posting.title)
        company_slug = _slugify(posting.company)
        location_slug = _slugify(posting.location)
        signature = f"{title_slug}|{company_slug}|{location_slug}"
        if signature in seen_signatures:
            duplicates_removed += 1
            continue

        desc_norm = _slugify(posting.description[:280])
        content_hash = hashlib.sha256(f"{title_slug}|{company_slug}|{desc_norm}".encode("utf-8")).hexdigest()[:20]
        if desc_norm and content_hash in seen_content_hashes:
            duplicates_removed += 1
            continue

        if ext_id:
            seen_ids.add(ext_id)
        if url_key:
            seen_urls.add(url_key)
        seen_signatures.add(signature)
        if desc_norm:
            seen_content_hashes.add(content_hash)

        if request is not None and not _is_relevant_posting(posting, request):
            continue
        unique.append(posting)

    return unique, duplicates_removed


def evaluate_salary_confidence(disclosed_count: int, disclosure_pct: float) -> tuple[ConfidenceLevel, str]:
    if disclosed_count >= 25 and disclosure_pct >= 30.0:
        return (
            "High",
            f"Derived from {disclosed_count} verified postings with disclosed compensation ({disclosure_pct:.1f}% disclosure rate; threshold >=25 postings and >=30%).",
        )
    if disclosed_count >= 10 and disclosure_pct >= 15.0:
        return (
            "Medium",
            f"Derived from {disclosed_count} disclosed postings ({disclosure_pct:.1f}% disclosure rate; partial evidence between 10-24 postings or 15%-29%).",
        )
    return (
        "Low",
        f"Only {disclosed_count} postings ({disclosure_pct:.1f}%) disclosed compensation; percentiles are directional only (threshold <10 disclosed or <15%).",
    )


def evaluate_volume_confidence(relevant_postings: int, unique_employers: int) -> tuple[ConfidenceLevel, str]:
    if relevant_postings >= 50 and unique_employers >= 15:
        return (
            "High",
            f"Grounded in {relevant_postings} deduplicated postings across {unique_employers} unique employers (threshold >=50 postings and >=15 employers).",
        )
    if relevant_postings >= 15 and unique_employers >= 5:
        return (
            "Medium",
            f"Grounded in {relevant_postings} deduplicated postings across {unique_employers} employers (partial evidence threshold >=15 postings and >=5 employers).",
        )
    return (
        "Low",
        f"Limited evidence with {relevant_postings} relevant postings across {unique_employers} employers (threshold <15 postings or <5 employers).",
    )


def compute_posting_annual_salary(posting: NormalizedJobPosting, target_currency: str) -> Optional[float]:
    if posting.salary_is_predicted:
        return None
    s_min = posting.salary_min
    s_max = posting.salary_max
    if s_min is None and s_max is None:
        return None
    if s_min is not None and s_max is not None:
        raw = (s_min + s_max) / 2.0
    else:
        raw = s_min if s_min is not None else float(s_max)
    annual_source = normalize_annual_salary(raw, posting.source_currency)
    return round(convert_currency(annual_source, posting.source_currency, target_currency), 2)


def compute_salary_stats(
    postings: list[NormalizedJobPosting],
    target_currency: str,
) -> SalaryStats:
    total = len(postings)
    disclosed_values: list[float] = []
    predicted_excluded = 0
    source_currencies: set[str] = set()
    fx_applied = False

    for posting in postings:
        if posting.salary_is_predicted and (posting.salary_min is not None or posting.salary_max is not None):
            predicted_excluded += 1
            continue
        val = compute_posting_annual_salary(posting, target_currency)
        if val is not None and val > 0:
            disclosed_values.append(val)
            source_currencies.add(posting.source_currency.upper())
            if posting.source_currency.upper() != target_currency.upper():
                fx_applied = True

    disclosed_count = len(disclosed_values)
    disclosure_pct = round((disclosed_count / total) * 100.0, 1) if total > 0 else 0.0
    confidence, reason = evaluate_salary_confidence(disclosed_count, disclosure_pct)

    if disclosed_count == 0:
        return SalaryStats(
            currency=target_currency.upper(),
            disclosed_count=0,
            total_postings=total,
            disclosure_pct=0.0,
            confidence="Low",
            confidence_reason=reason,
            predicted_excluded_count=predicted_excluded,
            fx_conversion_applied=fx_applied,
            source_currencies=sorted(source_currencies),
        )

    series = pd.Series(disclosed_values, dtype="float64")
    return SalaryStats(
        currency=target_currency.upper(),
        disclosed_count=disclosed_count,
        total_postings=total,
        disclosure_pct=disclosure_pct,
        min_salary=round(float(series.min()), 2),
        p25_salary=round(float(series.quantile(0.25)), 2),
        median_salary=round(float(series.median()), 2),
        p75_salary=round(float(series.quantile(0.75)), 2),
        max_salary=round(float(series.max()), 2),
        confidence=confidence,
        confidence_reason=reason,
        predicted_excluded_count=predicted_excluded,
        fx_conversion_applied=fx_applied,
        source_currencies=sorted(source_currencies),
    )


def compute_top_employers(
    postings: list[NormalizedJobPosting],
    target_currency: str,
    limit: int = 8,
) -> tuple[int, list[EmployerMetric]]:
    employer_posts: dict[str, list[NormalizedJobPosting]] = {}
    for posting in postings:
        company = posting.company.strip() or "Undisclosed Employer"
        if company.lower() == "undisclosed employer":
            continue
        employer_posts.setdefault(company, []).append(posting)

    unique_count = len(employer_posts) if employer_posts else len({p.company for p in postings})
    ranked = sorted(employer_posts.items(), key=lambda kv: (-len(kv[1]), kv[0]))[:limit]

    metrics: list[EmployerMetric] = []
    for company, items in ranked:
        salaries = [
            sal
            for item in items
            if (sal := compute_posting_annual_salary(item, target_currency)) is not None
        ]
        avg_salary = round(sum(salaries) / len(salaries), 2) if salaries else None
        metrics.append(
            EmployerMetric(
                company=company,
                posting_count=len(items),
                avg_disclosed_salary=avg_salary,
                currency=target_currency.upper(),
            )
        )
    return unique_count, metrics


def _parse_created_dt(created: Optional[str]) -> Optional[datetime]:
    if not created:
        return None
    text = created.strip().replace("Z", "+00:00")
    try:
        dt = datetime.fromisoformat(text)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError:
        return None


def compute_recency_distribution(
    postings: list[NormalizedJobPosting],
    reference_now: Optional[datetime] = None,
) -> tuple[list[RecencyBucket], float]:
    now = reference_now or datetime.now(timezone.utc)
    buckets = {
        "30d ago": 0,
        "21d ago": 0,
        "14d ago": 0,
        "Last 7d": 0,
    }
    dated_total = 0
    for posting in postings:
        dt = _parse_created_dt(posting.created)
        if dt is None:
            continue
        dated_total += 1
        age_days = max(0, (now - dt).days)
        if age_days <= 7:
            buckets["Last 7d"] += 1
        elif age_days <= 14:
            buckets["14d ago"] += 1
        elif age_days <= 21:
            buckets["21d ago"] += 1
        else:
            buckets["30d ago"] += 1

    denom = dated_total if dated_total > 0 else max(1, len(postings))
    distribution = [
        RecencyBucket(
            label=label,
            count=count,
            share_pct=round((count / denom) * 100.0, 1) if dated_total > 0 else 0.0,
        )
        for label, count in buckets.items()
    ]
    recent_7d_pct = round((buckets["Last 7d"] / denom) * 100.0, 1) if dated_total > 0 else 0.0
    return distribution, recent_7d_pct


def determine_hiring_outlook(
    relevant_postings: int,
    unique_employers: int,
    recent_7d_pct: float,
) -> tuple[HiringOutlookLabel, str, str]:
    if relevant_postings == 0:
        return (
            "Hard to fill",
            "Insufficient active listings retrieved to confirm active candidate liquidity.",
            "0 relevant postings verified in current run.",
        )
    ratio = relevant_postings / max(1, unique_employers)
    if unique_employers >= 25 and (relevant_postings >= 80 or recent_7d_pct >= 35.0):
        return (
            "Competitive",
            "Multiple employers are actively hiring for the same target profile, increasing competition for candidates.",
            f"{unique_employers} unique companies posted {relevant_postings} roles, with {recent_7d_pct:.1f}% posted within the last 7 days.",
        )
    if relevant_postings < 25 and unique_employers >= 10:
        return (
            "Hard to fill",
            "Tight active supply with relatively few openings distributed across competing teams.",
            f"Only {relevant_postings} relevant roles across {unique_employers} employers (avg {ratio:.1f} roles/company).",
        )
    return (
        "Favourable",
        "Healthy posting volume relative to employer competition indicates a balanced talent acquisition market.",
        f"{relevant_postings} active roles across {unique_employers} unique employers ({recent_7d_pct:.1f}% added in the last 7 days).",
    )


def build_confidence_evidence(
    relevant_postings: int,
    unique_employers: int,
    salary_stats: SalaryStats,
) -> tuple[ConfidenceLevel, list[ConfidenceEvidence]]:
    vol_level, vol_summary = evaluate_volume_confidence(relevant_postings, unique_employers)
    skills_level = vol_level
    skills_summary = (
        f"Extracted and normalized across {relevant_postings} deduplicated postings; each skill counted at most once per posting."
        if relevant_postings > 0
        else "No postings available for skill frequency extraction."
    )

    evidence = [
        ConfidenceEvidence(
            dimension="Market Volume & Demand",
            level=vol_level,
            sample_size=relevant_postings,
            evidence_summary=vol_summary,
            threshold_rule="High >=50 postings & >=15 employers | Medium >=15 postings & >=5 employers | Low otherwise",
        ),
        ConfidenceEvidence(
            dimension="Salary Benchmark Evidence",
            level=salary_stats.confidence,
            sample_size=salary_stats.disclosed_count,
            evidence_summary=salary_stats.confidence_reason,
            threshold_rule="High >=25 disclosed & >=30% rate | Medium >=10 disclosed & >=15% rate | Low otherwise",
        ),
        ConfidenceEvidence(
            dimension="Skills Frequency Evidence",
            level=skills_level,
            sample_size=relevant_postings,
            evidence_summary=skills_summary,
            threshold_rule="High >=50 postings & >=15 employers | Medium >=15 postings & >=5 employers | Low otherwise",
        ),
    ]

    score_map = {"High": 3, "Medium": 2, "Low": 1}
    if relevant_postings == 0:
        overall: ConfidenceLevel = "Low"
    else:
        min_score = min(score_map[vol_level], max(1, score_map[salary_stats.confidence]))
        if vol_level == "High" and salary_stats.confidence == "High":
            overall = "High"
        elif min_score >= 2 or vol_level in {"High", "Medium"}:
            overall = "Medium"
        else:
            overall = "Low"
    return overall, evidence
