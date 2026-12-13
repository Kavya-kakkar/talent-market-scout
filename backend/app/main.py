from __future__ import annotations

import json
from typing import Literal, Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from app.config import get_settings
from app.graph.workflow import ResearchRunner
from app.schemas.market_brief import (
    DashboardOverviewResponse,
    MarketBrief,
    MarketBriefSummary,
    SalaryInsightsResponse,
    SkillsIntelligenceResponse,
)
from app.schemas.profile import (
    AuthSessionResponse,
    ChangePasswordRequest,
    LoginRequest,
    LogoutRequest,
    RegisterRequest,
    UserProfile,
    UserProfileUpdate,
)
from app.schemas.request import (
    HiringRequest,
    ResearchRunStatus,
    ResearchStartResponse,
    ResumeResearchRequest,
)
from app.services.report import render_markdown_brief


def create_app(runner: Optional[ResearchRunner] = None) -> FastAPI:
    settings = get_settings()
    active_runner = runner or ResearchRunner()

    application = FastAPI(
        title="Talent Market Scout API",
        version="1.0.0",
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    application.state.runner = active_runner

    def _extract_bearer(authorization: Optional[str]) -> Optional[str]:
        if not authorization:
            return None
        parts = authorization.strip().split(" ", 1)
        if len(parts) == 2 and parts[0].lower() == "bearer":
            return parts[1].strip() or None
        return None

    async def require_authenticated_user(
        authorization: Optional[str] = Header(default=None),
        token: Optional[str] = Query(default=None),
    ) -> UserProfile:
        active_token = _extract_bearer(authorization) or token
        profile = active_runner.report_store.verify_token(active_token)
        if profile is None:
            raise HTTPException(status_code=401, detail="Authentication required.")
        return profile

    @application.get("/api/health")
    async def health_check() -> dict:
        current_settings = get_settings()
        return {
            "status": "ok",
            "openai_configured": current_settings.has_openai,
            "adzuna_configured": current_settings.has_adzuna,
            "openai_model": current_settings.openai_model,
        }

    @application.get("/api/auth/session", response_model=AuthSessionResponse)
    async def get_auth_session(
        authorization: Optional[str] = Header(default=None),
    ) -> AuthSessionResponse:
        active_token = _extract_bearer(authorization)
        profile = active_runner.report_store.verify_token(active_token)
        if profile is None:
            return AuthSessionResponse(authenticated=False, session_token=None, profile=None)
        return AuthSessionResponse(
            authenticated=True,
            session_token=active_token,
            profile=profile,
        )

    @application.post("/api/auth/register", response_model=AuthSessionResponse, status_code=201)
    async def register(payload: RegisterRequest) -> AuthSessionResponse:
        ok, active_token, profile, error_msg = active_runner.report_store.register_user(payload)
        if not ok or profile is None:
            raise HTTPException(status_code=409, detail=error_msg or "Registration failed.")
        return AuthSessionResponse(
            authenticated=True,
            session_token=active_token,
            profile=profile,
        )

    @application.post("/api/auth/login", response_model=AuthSessionResponse)
    async def login(payload: LoginRequest) -> AuthSessionResponse:
        ok, active_token, profile = active_runner.report_store.authenticate_user(
            email=payload.email,
            password=payload.password,
        )
        if not ok or profile is None:
            raise HTTPException(
                status_code=401,
                detail="Invalid email or password.",
            )
        return AuthSessionResponse(
            authenticated=True,
            session_token=active_token,
            profile=profile,
        )

    @application.post("/api/auth/logout")
    async def logout(
        payload: Optional[LogoutRequest] = None,
        authorization: Optional[str] = Header(default=None),
    ) -> dict:
        active_token = _extract_bearer(authorization) or (payload.session_token if payload else None)
        active_runner.report_store.revoke_token(active_token)
        return {"authenticated": False, "logged_out": True}

    @application.post("/api/auth/change-password")
    async def change_password(
        payload: ChangePasswordRequest,
        current_user: UserProfile = Depends(require_authenticated_user),
    ) -> dict:
        ok, error_msg = active_runner.report_store.change_user_password(
            user_id=current_user.user_id,
            current_password=payload.current_password,
            new_password=payload.new_password,
        )
        if not ok:
            raise HTTPException(status_code=400, detail=error_msg or "Unable to change password.")
        return {"updated": True}

    @application.get("/api/profile", response_model=UserProfile)
    async def get_profile(
        current_user: UserProfile = Depends(require_authenticated_user),
    ) -> UserProfile:
        return current_user

    @application.put("/api/profile", response_model=UserProfile)
    async def update_profile(
        payload: UserProfileUpdate,
        current_user: UserProfile = Depends(require_authenticated_user),
    ) -> UserProfile:
        ok, updated, error_msg = active_runner.report_store.update_user_profile(
            user_id=current_user.user_id,
            update=payload,
        )
        if not ok or updated is None:
            raise HTTPException(status_code=409, detail=error_msg or "Unable to update profile.")
        return updated

    @application.post("/api/research/start", response_model=ResearchStartResponse)
    async def start_research(
        payload: HiringRequest,
        wait: bool = Query(default=False),
        current_user: UserProfile = Depends(require_authenticated_user),
    ) -> ResearchStartResponse:
        run = await active_runner.start_research(payload, wait_for_completion=wait)
        return ResearchStartResponse(
            thread_id=run.thread_id,
            status=run.status,
            clarification=run.clarification,
            report_id=run.report_id,
            run=run,
        )

    @application.post("/api/research/{thread_id}/resume", response_model=ResearchStartResponse)
    async def resume_research(
        thread_id: str,
        payload: ResumeResearchRequest,
        wait: bool = Query(default=False),
        current_user: UserProfile = Depends(require_authenticated_user),
    ) -> ResearchStartResponse:
        existing = active_runner.report_store.get_run(thread_id)
        if existing is None:
            raise HTTPException(status_code=404, detail="Research thread not found.")
        if existing.status != "awaiting_clarification":
            raise HTTPException(
                status_code=400,
                detail=f"Thread is currently '{existing.status}' and is not awaiting clarification.",
            )
        run = await active_runner.resume_research(
            thread_id=thread_id,
            answers=payload.answers,
            wait_for_completion=wait,
        )
        if run is None:
            raise HTTPException(status_code=404, detail="Research thread not found.")
        return ResearchStartResponse(
            thread_id=run.thread_id,
            status=run.status,
            clarification=run.clarification,
            report_id=run.report_id,
            run=run,
        )

    @application.get("/api/research", response_model=list[ResearchRunStatus])
    async def list_research_runs(
        current_user: UserProfile = Depends(require_authenticated_user),
    ) -> list[ResearchRunStatus]:
        return active_runner.report_store.list_runs()

    @application.get("/api/research/{thread_id}", response_model=ResearchRunStatus)
    async def get_research_run(
        thread_id: str,
        current_user: UserProfile = Depends(require_authenticated_user),
    ) -> ResearchRunStatus:
        run = active_runner.report_store.get_run(thread_id)
        if run is None:
            raise HTTPException(status_code=404, detail="Research thread not found.")
        return run

    @application.get("/api/research/{thread_id}/stream")
    async def stream_research_run(
        thread_id: str,
        current_user: UserProfile = Depends(require_authenticated_user),
    ) -> StreamingResponse:
        run = active_runner.report_store.get_run(thread_id)
        if run is None:
            raise HTTPException(status_code=404, detail="Research thread not found.")

        async def event_generator():
            async for update in active_runner.subscribe(thread_id):
                data = json.dumps(update.model_dump())
                yield f"event: status\ndata: {data}\n\n"

        return StreamingResponse(
            event_generator(),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no",
            },
        )

    @application.get("/api/dashboard/overview", response_model=DashboardOverviewResponse)
    async def get_dashboard_overview(
        current_user: UserProfile = Depends(require_authenticated_user),
    ) -> DashboardOverviewResponse:
        return active_runner.report_store.build_dashboard_overview()

    @application.get("/api/reports", response_model=list[MarketBriefSummary])
    async def list_reports(
        q: str = Query(default=""),
        location: str = Query(default=""),
        role: str = Query(default=""),
        outlook: str = Query(default=""),
        days: Optional[int] = Query(default=None, ge=1, le=3650),
        current_user: UserProfile = Depends(require_authenticated_user),
    ) -> list[MarketBriefSummary]:
        return active_runner.report_store.list_report_summaries(
            q=q,
            location=location,
            role=role,
            outlook=outlook,
            days=days,
        )

    @application.get("/api/reports/{report_id}")
    async def get_report(
        report_id: str,
        current_user: UserProfile = Depends(require_authenticated_user),
    ) -> dict:
        brief: Optional[MarketBrief] = active_runner.report_store.get_report(report_id)
        if brief is None:
            raise HTTPException(status_code=404, detail="Market report not found.")
        return {
            "brief": brief.model_dump(),
            "markdown": render_markdown_brief(brief),
        }

    @application.get("/api/reports/{report_id}/export")
    async def export_report(
        report_id: str,
        format: Literal["json", "markdown"] = Query(default="json"),
        current_user: UserProfile = Depends(require_authenticated_user),
    ) -> Response:
        brief = active_runner.report_store.get_report(report_id)
        if brief is None:
            raise HTTPException(status_code=404, detail="Market report not found.")
        slug = f"{brief.job_role}_{brief.location}".lower().replace(" ", "_")
        if format == "markdown":
            md_text = render_markdown_brief(brief)
            return Response(
                content=md_text,
                media_type="text/markdown; charset=utf-8",
                headers={
                    "Content-Disposition": f'attachment; filename="{slug}_brief.md"',
                },
            )
        json_text = json.dumps(brief.model_dump(), indent=2)
        return Response(
            content=json_text,
            media_type="application/json; charset=utf-8",
            headers={
                "Content-Disposition": f'attachment; filename="{slug}_brief.json"',
            },
        )

    @application.get("/api/intelligence/skills", response_model=SkillsIntelligenceResponse)
    async def get_skills_intelligence(
        role: str = Query(default=""),
        location: str = Query(default=""),
        seniority: str = Query(default=""),
        current_user: UserProfile = Depends(require_authenticated_user),
    ) -> SkillsIntelligenceResponse:
        return active_runner.report_store.build_skills_intelligence(
            role=role,
            location=location,
            seniority=seniority,
        )

    @application.get("/api/intelligence/salaries", response_model=SalaryInsightsResponse)
    async def get_salary_insights(
        role: str = Query(default=""),
        location: str = Query(default=""),
        currency: str = Query(default="INR"),
        current_user: UserProfile = Depends(require_authenticated_user),
    ) -> SalaryInsightsResponse:
        return active_runner.report_store.build_salary_insights(
            role=role,
            location=location,
            currency=currency,
        )

    return application


app = create_app()
