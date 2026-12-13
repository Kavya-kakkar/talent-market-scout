from __future__ import annotations

import json
import secrets
import threading
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional

from app.config import get_settings
from app.schemas.market_brief import (
    ConfidenceLevel,
    DashboardOverviewResponse,
    EmployerSalaryComparisonRow,
    LocationSalaryRow,
    LocationSkillComparisonRow,
    MarketBrief,
    MarketBriefSummary,
    SalaryInsightsResponse,
    SenioritySalaryRow,
    SkillMetric,
    SkillsIntelligenceResponse,
    WeeklyTrendPoint,
)
from app.schemas.profile import (
    NotificationPreferences,
    RegisterRequest,
    StoredUserAccount,
    UserProfile,
    UserProfileUpdate,
)
from app.schemas.request import ResearchRunStatus
from app.services.analysis import convert_currency
from app.services.auth import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)


def _default_user_account() -> StoredUserAccount:
    now = datetime.now(timezone.utc).isoformat()
    profile = UserProfile(
        user_id="usr_kavya",
        full_name="Kavya",
        email="kavya@talentmarketscout.ai",
        job_title="AI Research Analyst",
        organization="Talent Market Scout",
        account_status="Active",
        preferred_currency="INR",
        default_location="Bengaluru, India",
        notification_preferences=NotificationPreferences(),
        created_at=now,
        last_login=now,
    )
    return StoredUserAccount(
        user_id=profile.user_id,
        password_hash=hash_password("Scout@2026"),
        profile=profile,
    )


class ReportStore:
    def __init__(self, store_path: Optional[Path] = None) -> None:
        settings = get_settings()
        self._store_path = store_path if store_path is not None else settings.reports_store_path
        self._lock = threading.Lock()
        self._reports: dict[str, MarketBrief] = {}
        self._runs: dict[str, ResearchRunStatus] = {}
        self._users: dict[str, StoredUserAccount] = {}
        self._revoked_jtis: set[str] = set()
        self._auth_secret: str = settings.auth_secret_key or secrets.token_urlsafe(32)
        self._token_ttl_hours: int = settings.auth_token_ttl_hours
        self._load_from_disk()
        if not self._users:
            default_acc = _default_user_account()
            self._users[default_acc.user_id] = default_acc

    def _load_from_disk(self) -> None:
        if not self._store_path.exists():
            return
        try:
            raw = json.loads(self._store_path.read_text(encoding="utf-8"))
            for item in raw.get("reports", []):
                brief = MarketBrief.model_validate(item)
                self._reports[brief.report_id] = brief
            for item in raw.get("runs", []):
                run = ResearchRunStatus.model_validate(item)
                self._runs[run.thread_id] = run
            if not get_settings().auth_secret_key and raw.get("auth_secret"):
                self._auth_secret = str(raw["auth_secret"])
            for item in raw.get("users", []):
                account = StoredUserAccount.model_validate(item)
                self._users[account.user_id] = account
            if not self._users and raw.get("profile"):
                migrated_profile = UserProfile.model_validate(raw["profile"])
                self._users[migrated_profile.user_id] = StoredUserAccount(
                    user_id=migrated_profile.user_id,
                    password_hash=hash_password("Scout@2026"),
                    profile=migrated_profile,
                )
            self._revoked_jtis = set(raw.get("revoked_jtis", []))
        except Exception:
            self._reports = {}
            self._runs = {}
            self._users = {}
            self._revoked_jtis = set()

    def _save_to_disk(self) -> None:
        try:
            self._store_path.parent.mkdir(parents=True, exist_ok=True)
            payload = {
                "reports": [r.model_dump() for r in self._reports.values()],
                "runs": [run.model_dump() for run in self._runs.values()],
                "auth_secret": self._auth_secret,
                "users": [u.model_dump() for u in self._users.values()],
                "revoked_jtis": sorted(self._revoked_jtis)[-500:],
            }
            self._store_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        except Exception:
            pass

    def save_run(self, run: ResearchRunStatus, persist: bool = False) -> None:
        with self._lock:
            self._runs[run.thread_id] = run
            if persist:
                self._save_to_disk()

    def get_run(self, thread_id: str) -> Optional[ResearchRunStatus]:
        with self._lock:
            return self._runs.get(thread_id)

    def list_runs(self) -> list[ResearchRunStatus]:
        with self._lock:
            return sorted(self._runs.values(), key=lambda r: r.updated_at, reverse=True)

    def save_report(self, brief: MarketBrief) -> None:
        with self._lock:
            self._reports[brief.report_id] = brief
            self._save_to_disk()

    def get_report(self, report_id: str) -> Optional[MarketBrief]:
        with self._lock:
            if report_id in self._reports:
                return self._reports[report_id]
            for brief in self._reports.values():
                if brief.thread_id == report_id:
                    return brief
            return None

    def _all_reports(self) -> list[MarketBrief]:
        with self._lock:
            return sorted(self._reports.values(), key=lambda r: r.created_at, reverse=True)

    @staticmethod
    def to_summary(brief: MarketBrief) -> MarketBriefSummary:
        return MarketBriefSummary(
            report_id=brief.report_id,
            thread_id=brief.thread_id,
            report_name=f"{brief.job_role} — {brief.location}",
            job_role=brief.job_role,
            location=brief.location,
            seniority=brief.seniority,
            currency=brief.currency,
            total_relevant_postings=brief.total_relevant_postings,
            unique_employers_count=brief.unique_employers_count,
            median_salary=brief.salary_stats.median_salary,
            salary_disclosure_pct=brief.salary_stats.disclosure_pct,
            hiring_outlook=brief.hiring_outlook,
            overall_confidence=brief.overall_confidence,
            created_at=brief.created_at,
        )

    def list_report_summaries(
        self,
        q: str = "",
        location: str = "",
        role: str = "",
        outlook: str = "",
        days: Optional[int] = None,
    ) -> list[MarketBriefSummary]:
        reports = self._all_reports()
        cutoff: Optional[datetime] = None
        if days is not None and days > 0:
            cutoff = datetime.now(timezone.utc) - timedelta(days=days)

        q_lower = q.strip().lower()
        loc_lower = location.strip().lower()
        role_lower = role.strip().lower()
        outlook_lower = outlook.strip().lower()

        filtered: list[MarketBriefSummary] = []
        for brief in reports:
            if cutoff is not None:
                try:
                    created_dt = datetime.fromisoformat(brief.created_at.replace("Z", "+00:00"))
                    if created_dt.tzinfo is None:
                        created_dt = created_dt.replace(tzinfo=timezone.utc)
                    if created_dt < cutoff:
                        continue
                except ValueError:
                    pass
            if loc_lower and loc_lower not in brief.location.lower():
                continue
            if role_lower and role_lower not in brief.job_role.lower():
                continue
            if outlook_lower and outlook_lower != brief.hiring_outlook.lower():
                continue
            if q_lower:
                hay = f"{brief.job_role} {brief.location} {brief.seniority} {brief.hiring_outlook}".lower()
                if q_lower not in hay:
                    continue
            filtered.append(self.to_summary(brief))
        return filtered

    def build_dashboard_overview(self) -> DashboardOverviewResponse:
        reports = self._all_reports()
        total_postings = sum(r.total_relevant_postings for r in reports)
        unique_locations = {r.location.strip().lower() for r in reports if r.location.strip()}
        unique_countries = {
            r.salary_stats.source_currencies[0]
            for r in reports
            if r.salary_stats.source_currencies
        }
        if reports:
            total_disclosed = sum(r.salary_stats.disclosed_count for r in reports)
            total_analyzed = sum(r.salary_stats.total_postings for r in reports)
            avg_disclosure = round((total_disclosed / total_analyzed) * 100.0, 1) if total_analyzed > 0 else 0.0
        else:
            avg_disclosure = 0.0

        skill_totals: dict[str, int] = {}
        skill_cats: dict[str, str] = {}
        for brief in reports:
            for sk in brief.skills:
                skill_totals[sk.skill] = skill_totals.get(sk.skill, 0) + sk.posting_count
                skill_cats[sk.skill] = sk.category

        top_skills: list[SkillMetric] = []
        if total_postings > 0:
            ranked = sorted(skill_totals.items(), key=lambda kv: (-kv[1], kv[0]))[:6]
            top_skills = [
                SkillMetric(
                    rank=idx,
                    skill=name,
                    posting_count=cnt,
                    share_pct=round((cnt / total_postings) * 100.0, 1),
                    category=skill_cats.get(name, "Other"),
                )
                for idx, (name, cnt) in enumerate(ranked, start=1)
            ]

        bucket_totals: dict[str, int] = {"30d ago": 0, "21d ago": 0, "14d ago": 0, "Last 7d": 0}
        for brief in reports:
            for b in brief.recency_distribution:
                if b.label in bucket_totals:
                    bucket_totals[b.label] += b.count
        demand_trend = [WeeklyTrendPoint(label=k, postings=v) for k, v in bucket_totals.items()]

        recent_activity: list[dict] = []
        for run in self.list_runs()[:6]:
            if run.activity_log:
                latest = run.activity_log[0]
                recent_activity.append(
                    {
                        "thread_id": run.thread_id,
                        "title": latest.title,
                        "subtitle": f"{run.request.job_role} · {run.request.location}",
                        "timestamp": latest.timestamp,
                        "level": latest.level,
                    }
                )

        return DashboardOverviewResponse(
            total_postings_analyzed=total_postings,
            markets_researched=len(unique_locations),
            regions_count=len(unique_countries) if unique_countries else (1 if reports else 0),
            average_salary_disclosure_pct=avg_disclosure,
            active_reports_count=len(reports),
            recent_reports=[self.to_summary(r) for r in reports[:8]],
            demand_trend=demand_trend,
            top_skills=top_skills,
            recent_activity=recent_activity,
        )

    def build_skills_intelligence(
        self,
        role: str = "",
        location: str = "",
        seniority: str = "",
    ) -> SkillsIntelligenceResponse:
        all_reports = self._all_reports()
        available_roles = sorted({r.job_role for r in all_reports})
        available_locations = sorted({r.location for r in all_reports})
        available_seniorities = sorted({r.seniority for r in all_reports})

        filtered = [
            r
            for r in all_reports
            if (not role or role.lower() in r.job_role.lower())
            and (not location or location.lower() in r.location.lower())
            and (not seniority or seniority.lower() == r.seniority.lower())
        ]

        total_postings = sum(r.total_relevant_postings for r in filtered)
        if total_postings == 0:
            return SkillsIntelligenceResponse(
                total_postings_analyzed=0,
                overall_confidence="Low",
                available_roles=available_roles,
                available_locations=available_locations,
                available_seniorities=available_seniorities,
            )

        skill_counts: dict[str, int] = {}
        skill_cats: dict[str, str] = {}
        cat_counts: dict[str, int] = {}
        loc_postings: dict[str, int] = {}
        loc_skill_counts: dict[str, dict[str, int]] = {}

        for brief in filtered:
            loc = brief.location
            loc_postings[loc] = loc_postings.get(loc, 0) + brief.total_relevant_postings
            loc_map = loc_skill_counts.setdefault(loc, {})
            for sk in brief.skills:
                skill_counts[sk.skill] = skill_counts.get(sk.skill, 0) + sk.posting_count
                skill_cats[sk.skill] = sk.category
                cat_counts[sk.category] = cat_counts.get(sk.category, 0) + sk.posting_count
                loc_map[sk.skill] = loc_map.get(sk.skill, 0) + sk.posting_count

        ranked_skills = sorted(skill_counts.items(), key=lambda kv: (-kv[1], kv[0]))[:10]
        top_skills = [
            SkillMetric(
                rank=idx,
                skill=name,
                posting_count=cnt,
                share_pct=round((cnt / total_postings) * 100.0, 1),
                category=skill_cats.get(name, "Other"),
            )
            for idx, (name, cnt) in enumerate(ranked_skills, start=1)
        ]

        total_mentions = sum(cat_counts.values()) or 1
        category_shares = {
            cat: round((cnt / total_mentions) * 100.0, 1)
            for cat, cnt in sorted(cat_counts.items(), key=lambda kv: -kv[1])
        }

        locations = sorted(loc_postings.keys())[:5]
        location_comparison: list[LocationSkillComparisonRow] = []
        for sk in top_skills[:6]:
            shares: dict[str, float] = {}
            for loc in locations:
                denom = loc_postings.get(loc, 0)
                cnt = loc_skill_counts.get(loc, {}).get(sk.skill, 0)
                shares[loc] = round((cnt / denom) * 100.0, 1) if denom > 0 else 0.0
            location_comparison.append(
                LocationSkillComparisonRow(
                    skill=sk.skill,
                    category=sk.category,
                    location_shares=shares,
                )
            )

        confidence: ConfidenceLevel = "High" if total_postings >= 50 else ("Medium" if total_postings >= 15 else "Low")
        return SkillsIntelligenceResponse(
            total_postings_analyzed=total_postings,
            overall_confidence=confidence,
            top_skills=top_skills,
            category_shares=category_shares,
            locations=locations,
            location_comparison=location_comparison,
            available_roles=available_roles,
            available_locations=available_locations,
            available_seniorities=available_seniorities,
        )

    def build_salary_insights(
        self,
        role: str = "",
        location: str = "",
        currency: str = "INR",
    ) -> SalaryInsightsResponse:
        target_cur = (currency or "INR").upper()
        all_reports = self._all_reports()
        available_roles = sorted({r.job_role for r in all_reports})
        available_locations = sorted({r.location for r in all_reports})

        filtered = [
            r
            for r in all_reports
            if (not role or role.lower() in r.job_role.lower())
            and (not location or location.lower() in r.location.lower())
        ]

        total_disclosed = sum(r.salary_stats.disclosed_count for r in filtered)
        total_postings = sum(r.total_relevant_postings for r in filtered)
        avg_disclosure = round((total_disclosed / total_postings) * 100.0, 1) if total_postings > 0 else 0.0

        low_data = total_disclosed < 10 or avg_disclosure < 15.0
        low_data_message: Optional[str] = None
        if filtered and low_data:
            low_data_message = (
                f"Only {avg_disclosure:.1f}% of postings ({total_disclosed} of {total_postings}) disclosed compensation. "
                "Percentiles below are directional only (Low Confidence) and should not be used for formal band setting."
            )

        confidence: ConfidenceLevel = (
            "High"
            if total_disclosed >= 25 and avg_disclosure >= 30.0
            else ("Medium" if total_disclosed >= 10 and avg_disclosure >= 15.0 else "Low")
        )

        by_location_map: dict[str, list[MarketBrief]] = {}
        by_seniority_map: dict[str, list[MarketBrief]] = {}
        employer_salaries: dict[str, list[tuple[float, int]]] = {}
        disclosure_by_report: list[dict] = []

        for brief in filtered:
            by_location_map.setdefault(brief.location, []).append(brief)
            by_seniority_map.setdefault(brief.seniority, []).append(brief)
            disclosure_by_report.append(
                {
                    "label": f"{brief.job_role[:14]} ({brief.location.split(',')[0]})",
                    "disclosure_pct": brief.salary_stats.disclosure_pct,
                    "disclosed_count": brief.salary_stats.disclosed_count,
                }
            )
            for emp in brief.top_employers:
                if emp.avg_disclosed_salary is not None:
                    converted = convert_currency(emp.avg_disclosed_salary, emp.currency, target_cur)
                    employer_salaries.setdefault(emp.company, []).append((converted, emp.posting_count))

        def _agg_band(items: list[MarketBrief]) -> tuple[Optional[float], Optional[float], Optional[float], int, int]:
            p25s = [convert_currency(b.salary_stats.p25_salary, b.salary_stats.currency, target_cur) for b in items if b.salary_stats.p25_salary is not None]
            meds = [convert_currency(b.salary_stats.median_salary, b.salary_stats.currency, target_cur) for b in items if b.salary_stats.median_salary is not None]
            p75s = [convert_currency(b.salary_stats.p75_salary, b.salary_stats.currency, target_cur) for b in items if b.salary_stats.p75_salary is not None]
            disclosed = sum(b.salary_stats.disclosed_count for b in items)
            postings = sum(b.total_relevant_postings for b in items)
            return (
                round(sum(p25s) / len(p25s), 2) if p25s else None,
                round(sum(meds) / len(meds), 2) if meds else None,
                round(sum(p75s) / len(p75s), 2) if p75s else None,
                disclosed,
                postings,
            )

        by_location: list[LocationSalaryRow] = []
        for loc, items in sorted(by_location_map.items()):
            p25, med, p75, disclosed, postings = _agg_band(items)
            by_location.append(
                LocationSalaryRow(
                    location=loc,
                    currency=target_cur,
                    p25_salary=p25,
                    median_salary=med,
                    p75_salary=p75,
                    disclosed_count=disclosed,
                    total_postings=postings,
                )
            )

        by_seniority: list[SenioritySalaryRow] = []
        for sen, items in sorted(by_seniority_map.items()):
            p25, med, p75, _, _ = _agg_band(items)
            by_seniority.append(
                SenioritySalaryRow(
                    seniority=sen,
                    currency=target_cur,
                    p25_salary=p25,
                    median_salary=med,
                    p75_salary=p75,
                    sample_reports=len(items),
                )
            )

        market_medians = [r.median_salary for r in by_location if r.median_salary is not None]
        overall_market_median = sum(market_medians) / len(market_medians) if market_medians else None

        by_employer: list[EmployerSalaryComparisonRow] = []
        for company, entries in employer_salaries.items():
            total_emp_posts = sum(cnt for _, cnt in entries)
            weighted_sum = sum(val * cnt for val, cnt in entries)
            avg_emp = round(weighted_sum / max(1, total_emp_posts), 2)
            vs_pct = (
                round(((avg_emp - overall_market_median) / overall_market_median) * 100.0, 1)
                if overall_market_median and overall_market_median > 0
                else None
            )
            by_employer.append(
                EmployerSalaryComparisonRow(
                    company=company,
                    disclosed_roles=total_emp_posts,
                    median_salary=avg_emp,
                    vs_market_pct=vs_pct,
                    currency=target_cur,
                )
            )
        by_employer.sort(key=lambda r: (-r.disclosed_roles, -r.median_salary))

        return SalaryInsightsResponse(
            currency=target_cur,
            overall_confidence=confidence,
            low_data_warning=low_data and len(filtered) > 0,
            low_data_message=low_data_message,
            average_disclosure_pct=avg_disclosure,
            total_disclosed_postings=total_disclosed,
            total_postings=total_postings,
            by_location=by_location,
            by_seniority=by_seniority,
            by_employer=by_employer[:10],
            disclosure_by_report=disclosure_by_report[:8],
            available_roles=available_roles,
            available_locations=available_locations,
        )

    def _find_user_by_email(self, email: str) -> Optional[StoredUserAccount]:
        target = email.strip().lower()
        for account in self._users.values():
            if account.profile.email.lower() == target:
                return account
        return None

    def register_user(
        self,
        payload: RegisterRequest,
    ) -> tuple[bool, Optional[str], Optional[UserProfile], Optional[str]]:
        with self._lock:
            if self._find_user_by_email(payload.email) is not None:
                return False, None, None, "An account with this email address already exists."
            now = datetime.now(timezone.utc).isoformat()
            user_id = f"usr_{uuid.uuid4().hex[:10]}"
            profile = UserProfile(
                user_id=user_id,
                full_name=payload.full_name,
                email=payload.email,
                job_title=payload.job_title,
                organization=payload.organization,
                account_status="Active",
                preferred_currency=payload.preferred_currency,
                default_location=payload.default_location,
                notification_preferences=NotificationPreferences(),
                created_at=now,
                last_login=now,
            )
            account = StoredUserAccount(
                user_id=user_id,
                password_hash=hash_password(payload.password),
                profile=profile,
            )
            self._users[user_id] = account
            token, _ = create_access_token(
                user_id=user_id,
                email=profile.email,
                secret_key=self._auth_secret,
                ttl_hours=self._token_ttl_hours,
            )
            self._save_to_disk()
            return True, token, profile, None

    def authenticate_user(
        self,
        email: str,
        password: str,
    ) -> tuple[bool, Optional[str], Optional[UserProfile]]:
        with self._lock:
            account = self._find_user_by_email(email)
            if account is None:
                return False, None, None
            if account.profile.account_status != "Active":
                return False, None, None
            if not verify_password(password, account.password_hash):
                return False, None, None
            updated_profile = account.profile.model_copy(
                update={"last_login": datetime.now(timezone.utc).isoformat()}
            )
            self._users[account.user_id] = account.model_copy(
                update={"profile": updated_profile}
            )
            token, _ = create_access_token(
                user_id=account.user_id,
                email=updated_profile.email,
                secret_key=self._auth_secret,
                ttl_hours=self._token_ttl_hours,
            )
            self._save_to_disk()
            return True, token, updated_profile

    def verify_token(self, token: Optional[str]) -> Optional[UserProfile]:
        if not token:
            return None
        with self._lock:
            decoded = decode_access_token(token, self._auth_secret, verify_exp=True)
            if not decoded:
                return None
            jti = str(decoded.get("jti") or "")
            if not jti or jti in self._revoked_jtis:
                return None
            user_id = str(decoded.get("sub") or "")
            account = self._users.get(user_id)
            if account is None or account.profile.account_status != "Active":
                return None
            return account.profile

    def revoke_token(self, token: Optional[str]) -> None:
        if not token:
            return
        with self._lock:
            decoded = decode_access_token(token, self._auth_secret, verify_exp=False)
            if decoded and decoded.get("jti"):
                self._revoked_jtis.add(str(decoded["jti"]))
                self._save_to_disk()

    def update_user_profile(
        self,
        user_id: str,
        update: UserProfileUpdate,
    ) -> tuple[bool, Optional[UserProfile], Optional[str]]:
        with self._lock:
            account = self._users.get(user_id)
            if account is None:
                return False, None, "User account not found."
            existing_email_owner = self._find_user_by_email(update.email)
            if existing_email_owner is not None and existing_email_owner.user_id != user_id:
                return False, None, "That email address is already registered to another account."
            updated_profile = account.profile.model_copy(
                update={
                    "full_name": update.full_name,
                    "email": update.email,
                    "job_title": update.job_title,
                    "organization": update.organization,
                    "preferred_currency": update.preferred_currency,
                    "default_location": update.default_location,
                    "notification_preferences": update.notification_preferences,
                }
            )
            self._users[user_id] = account.model_copy(update={"profile": updated_profile})
            self._save_to_disk()
            return True, updated_profile, None

    def change_user_password(
        self,
        user_id: str,
        current_password: str,
        new_password: str,
    ) -> tuple[bool, Optional[str]]:
        with self._lock:
            account = self._users.get(user_id)
            if account is None:
                return False, "User account not found."
            if not verify_password(current_password, account.password_hash):
                return False, "Current password is incorrect."
            self._users[user_id] = account.model_copy(
                update={"password_hash": hash_password(new_password)}
            )
            self._save_to_disk()
            return True, None

