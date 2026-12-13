from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.graph.workflow import ResearchRunner
from app.main import create_app
from app.services.llm import LLMService
from app.services.store import ReportStore
from app.tools.adzuna import AdzunaClient


def _create_client(tmp_path: Path) -> TestClient:
    store = ReportStore(store_path=tmp_path / "reports_store.json")
    runner = ResearchRunner(
        adzuna_client=AdzunaClient(app_id="test", app_key="test"),
        llm_service=LLMService(api_key=""),
        report_store=store,
    )
    return TestClient(create_app(runner=runner))


def _auth_headers(client: TestClient, email: str = "kavya@talentmarketscout.ai", password: str = "Scout@2026") -> tuple[dict[str, str], dict]:
    login_res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert login_res.status_code == 200
    body = login_res.json()
    assert body["authenticated"] is True
    return {"Authorization": f"Bearer {body['session_token']}"}, body


def test_unauthenticated_access_is_rejected(tmp_path: Path) -> None:
    client = _create_client(tmp_path)
    session_res = client.get("/api/auth/session")
    assert session_res.status_code == 200
    assert session_res.json()["authenticated"] is False
    assert session_res.json()["session_token"] is None
    assert session_res.json()["profile"] is None

    assert client.get("/api/profile").status_code == 401
    assert client.get("/api/dashboard/overview").status_code == 401
    assert client.get("/api/reports").status_code == 401


def test_register_duplicate_validation_and_login(tmp_path: Path) -> None:
    client = _create_client(tmp_path)

    weak_res = client.post(
        "/api/auth/register",
        json={
            "full_name": "Aarav Mehta",
            "email": "aarav@example.com",
            "password": "short",
            "job_title": "Recruiter",
        },
    )
    assert weak_res.status_code == 422

    reg_res = client.post(
        "/api/auth/register",
        json={
            "full_name": "Aarav Mehta",
            "email": "aarav@example.com",
            "password": "StrongPassword!1",
            "job_title": "Talent Partner",
            "organization": "Scout Labs",
            "preferred_currency": "USD",
            "default_location": "New York, NY",
        },
    )
    assert reg_res.status_code == 201
    reg_body = reg_res.json()
    assert reg_body["authenticated"] is True
    assert reg_body["profile"]["email"] == "aarav@example.com"
    assert reg_body["profile"]["preferred_currency"] == "USD"

    dup_res = client.post(
        "/api/auth/register",
        json={
            "full_name": "Aarav Duplicate",
            "email": "AARAV@example.com",
            "password": "StrongPassword!2",
            "job_title": "Analyst",
        },
    )
    assert dup_res.status_code == 409

    headers = {"Authorization": f"Bearer {reg_body['session_token']}"}
    sess_res = client.get("/api/auth/session", headers=headers)
    assert sess_res.status_code == 200
    assert sess_res.json()["authenticated"] is True
    assert sess_res.json()["profile"]["full_name"] == "Aarav Mehta"


def test_profile_fetch_update_and_persistence(tmp_path: Path) -> None:
    client = _create_client(tmp_path)
    headers, login_body = _auth_headers(client)
    assert login_body["profile"]["full_name"] == "Kavya"

    update_payload = {
        "full_name": "Kavya Sharma",
        "email": "kavya.sharma@example.com",
        "job_title": "Lead Talent Strategist",
        "organization": "Acme Intelligence",
        "preferred_currency": "USD",
        "default_location": "Austin, TX",
        "notification_preferences": {
            "research_completed": True,
            "clarification_needed": False,
            "weekly_digest": True,
        },
    }
    put_res = client.put("/api/profile", json=update_payload, headers=headers)
    assert put_res.status_code == 200
    updated = put_res.json()
    assert updated["full_name"] == "Kavya Sharma"
    assert updated["email"] == "kavya.sharma@example.com"
    assert updated["preferred_currency"] == "USD"
    assert updated["notification_preferences"]["weekly_digest"] is True

    client_reloaded = _create_client(tmp_path)
    get_res = client_reloaded.get("/api/profile", headers=headers)
    assert get_res.status_code == 200
    assert get_res.json()["full_name"] == "Kavya Sharma"
    assert get_res.json()["default_location"] == "Austin, TX"

    relogin_res = client_reloaded.post(
        "/api/auth/login",
        json={"email": "kavya.sharma@example.com", "password": "Scout@2026"},
    )
    assert relogin_res.status_code == 200
    assert relogin_res.json()["profile"]["full_name"] == "Kavya Sharma"


def test_change_password_and_logout_revocation(tmp_path: Path) -> None:
    client = _create_client(tmp_path)
    headers, _ = _auth_headers(client)

    wrong_pw = client.post(
        "/api/auth/change-password",
        json={"current_password": "WrongPassword", "new_password": "NewPassword!99"},
        headers=headers,
    )
    assert wrong_pw.status_code == 400

    ok_pw = client.post(
        "/api/auth/change-password",
        json={"current_password": "Scout@2026", "new_password": "NewPassword!99"},
        headers=headers,
    )
    assert ok_pw.status_code == 200
    assert ok_pw.json()["updated"] is True

    old_login = client.post(
        "/api/auth/login",
        json={"email": "kavya@talentmarketscout.ai", "password": "Scout@2026"},
    )
    assert old_login.status_code == 401

    logout_res = client.post("/api/auth/logout", headers=headers)
    assert logout_res.status_code == 200
    assert logout_res.json()["logged_out"] is True

    assert client.get("/api/profile", headers=headers).status_code == 401
    assert client.get("/api/auth/session", headers=headers).json()["authenticated"] is False

    new_login = client.post(
        "/api/auth/login",
        json={"email": "kavya@talentmarketscout.ai", "password": "NewPassword!99"},
    )
    assert new_login.status_code == 200
    new_headers = {"Authorization": f"Bearer {new_login.json()['session_token']}"}
    assert client.get("/api/profile", headers=new_headers).status_code == 200
