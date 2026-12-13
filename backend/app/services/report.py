from __future__ import annotations

from app.schemas.market_brief import MarketBrief


def _fmt_money(amount: float | None, currency: str) -> str:
    if amount is None:
        return "N/A"
    if currency == "INR":
        if amount >= 100000:
            return f"₹{amount / 100000:.2f} LPA"
        return f"₹{amount:,.0f}"
    symbol = {"USD": "$", "GBP": "£", "EUR": "€", "AUD": "A$", "CAD": "C$", "SGD": "S$"}.get(currency, f"{currency} ")
    return f"{symbol}{amount:,.0f}"


def render_markdown_brief(brief: MarketBrief) -> str:
    s = brief.salary_stats
    lines: list[str] = [
        f"# Talent Market Intelligence Brief: {brief.job_role} — {brief.location}",
        "",
        f"- **Report ID:** `{brief.report_id}`",
        f"- **Thread ID:** `{brief.thread_id}`",
        f"- **Generated:** {brief.created_at}",
        f"- **Seniority:** {brief.seniority}",
        f"- **Work Arrangement:** {brief.work_arrangement}",
        f"- **Overall Confidence:** {brief.overall_confidence}",
        "",
        "## Executive Summary",
        brief.strategy.executive_summary,
        "",
        "## Market Overview",
        f"- **Total Relevant Postings:** {brief.total_relevant_postings}",
        f"- **Unique Employers Hiring:** {brief.unique_employers_count}",
        f"- **Salary Disclosure Rate:** {s.disclosure_pct:.1f}% ({s.disclosed_count} of {s.total_postings} postings)",
        f"- **Median Annual Salary ({s.currency}):** {_fmt_money(s.median_salary, s.currency)}",
        f"- **Hiring Outlook:** {brief.hiring_outlook} — {brief.hiring_outlook_rationale}",
        f"- **Outlook Evidence:** {brief.hiring_outlook_evidence}",
        "",
        f"## Compensation Benchmarks ({s.currency}, Annual)",
        f"- **Confidence:** {s.confidence} ({s.confidence_reason})",
        f"- **Min:** {_fmt_money(s.min_salary, s.currency)}",
        f"- **25th Percentile (P25):** {_fmt_money(s.p25_salary, s.currency)}",
        f"- **Median (P50):** {_fmt_money(s.median_salary, s.currency)}",
        f"- **75th Percentile (P75):** {_fmt_money(s.p75_salary, s.currency)}",
        f"- **Max:** {_fmt_money(s.max_salary, s.currency)}",
        "",
        "## Most Requested Skills",
    ]
    if brief.skills:
        lines.append("| Rank | Skill | Category | Postings | Share |")
        lines.append("| --- | --- | --- | ---: | ---: |")
        for sk in brief.skills:
            lines.append(f"| #{sk.rank} | {sk.skill} | {sk.category} | {sk.posting_count} | {sk.share_pct:.1f}% |")
    else:
        lines.append("No skill frequency data extracted.")

    lines.extend(["", "## Top Hiring Employers"])
    if brief.top_employers:
        lines.append("| Employer | Active Postings | Avg. Disclosed Salary |")
        lines.append("| --- | ---: | ---: |")
        for emp in brief.top_employers:
            lines.append(
                f"| {emp.company} | {emp.posting_count} | {_fmt_money(emp.avg_disclosed_salary, emp.currency)} |"
            )
    else:
        lines.append("No named employers available in retrieved postings.")

    lines.extend(
        [
            "",
            "## Recommended Hiring Strategy",
            f"- **Recommended Job Title:** {brief.strategy.recommended_job_title}",
            f"- **Recommended Salary Band:** {brief.strategy.recommended_salary_band}",
            f"- **Top Skills to Emphasize:** {', '.join(brief.strategy.top_skills_to_emphasize) or 'N/A'}",
            f"- **Hiring Observations:** {brief.strategy.hiring_observations}",
            "",
            "### Suggested Job Description Priorities",
        ]
    )
    for item in brief.strategy.jd_priorities:
        lines.append(f"- {item}")

    lines.extend(["", "### Market Insights"])
    for insight in brief.strategy.market_insights:
        lines.append(f"- {insight}")

    lines.extend(["", "## Confidence & Evidence"])
    for ev in brief.confidence_evidence:
        lines.append(f"- **{ev.dimension} ({ev.level}):** {ev.evidence_summary} *(Rule: {ev.threshold_rule})*")

    notes = brief.run_notes
    lines.extend(
        [
            "",
            "## Research Run Notes & Assumptions",
            f"- **Original Request:** {notes.original_request}",
            f"- **Clarified Request:** {notes.clarified_request}",
            f"- **Clarifications Applied:** {', '.join(notes.clarifications_applied) or 'None required'}",
            f"- **Queries Executed:** {', '.join(notes.search_queries_executed) or 'None'}",
            f"- **Fetched / Duplicates Removed / Analyzed:** {notes.total_fetched} / {notes.duplicates_removed} / {notes.relevant_postings}",
            f"- **Search Retries:** {notes.search_retries}",
            f"- **Data Source:** {notes.data_source}",
        ]
    )
    if notes.limitations:
        lines.append("- **Limitations & Notes:** " + "; ".join(notes.limitations))
    if notes.api_errors:
        lines.append("- **API Errors:** " + "; ".join(notes.api_errors))

    return "\n".join(lines)
