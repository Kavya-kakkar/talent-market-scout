from __future__ import annotations

import sys
from pathlib import Path

import httpx
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.graph.workflow import ResearchRunner
from app.main import create_app
from app.services.llm import LLMService
from app.services.store import ReportStore
from app.tools.adzuna import AdzunaClient


def _build_mock_transport(total_jobs: int = 40, include_salary: bool = True, fail_with_500: bool = False):
    def handler(request: httpx.Request) -> httpx.Response:
        if fail_with_500:
            return httpx.Response(500, json={"error": "upstream failure"})

        what = request.url.params.get("what", "")
        where = request.url.params.get("where", "")
        page_num = int(request.url.path.rstrip("/").split("/")[-1])
        per_page = int(request.url.params.get("results_per_page", "50"))

        if total_jobs == 5 and "India" not in where and "United States" not in where:
            count_for_query = 5 if page_num == 1 else 0
        else:
            start_idx = (page_num - 1) * per_page
            count_for_query = max(0, min(per_page, total_jobs - start_idx))

        results = []
        for idx in range(count_for_query):
            global_idx = ((page_num - 1) * per_page) + idx
            item = {
                "id": f"{what[:4]}-{where[:3]}-{page_num}-{global_idx}",
                "title": f"{what or 'Data Analyst'} {global_idx}",
                "company": {"display_name": f"Employer {global_idx % 18}"},
                "location": {"display_name": where or "Bengaluru"},
                "description": "Requires Python, SQL, Postgres, Power BI, and Excel experience.",
                "created": "2026-12-10T10:00:00Z",
                "redirect_url": f"https://jobs.example.com/{page_num}/{global_idx}",
                "salary_is_predicted": "0",
            }
            if include_salary:
                item["salary_min"] = 700000 + (idx * 5000)
                item["salary_max"] = 950000 + (idx * 5000)
            results.append(item)

        reported = total_jobs if count_for_query > 0 else 0
        return httpx.Response(200, json={"count": reported, "results": results})

    return httpx.MockTransport(handler)


def _create_test_client(
    tmp_path: Path,
    total_jobs: int = 40,
    include_salary: bool = True,
    fail_with_500: bool = False,
) -> TestClient:
    transport = _build_mock_transport(
        total_jobs=total_jobs,
        include_salary=include_salary,
        fail_with_500=fail_with_500,
    )
    adzuna = AdzunaClient(app_id="test_id", app_key="test_key", transport=transport)
    llm = LLMService(api_key="")
    store = ReportStore(store_path=tmp_path / "reports_store.json")
    runner = ResearchRunner(adzuna_client=adzuna, llm_service=llm, report_store=store)
    return TestClient(create_app(runner=runner))


def _auth_headers(client: TestClient) -> dict[str, str]:
    res = client.post(
        "/api/auth/login",
        json={"email": "kavya@talentmarketscout.ai", "password": "Scout@2026"},
    )
    assert res.status_code == 200
    return {"Authorization": f"Bearer {res.json()['session_token']}"}


def test_scenario_1_clear_request_skips_clarification_and_completes(tmp_path: Path) -> None:
    client = _create_test_client(tmp_path, total_jobs=40, include_salary=True)
    headers = _auth_headers(client)
    res = client.post(
        "/api/research/start?wait=true",
        json={
            "job_role": "Data Analyst",
            "location": "Bangalore",
            "seniority": "Mid-Level",
            "work_arrangement": "Hybrid",
            "currency": "INR",
            "target_postings": 40,
        },
        headers=headers,
    )
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "completed"
    assert body["clarification"] is None
    assert body["report_id"] is not None

    report_res = client.get(f"/api/reports/{body['report_id']}", headers=headers)
    assert report_res.status_code == 200
    brief = report_res.json()["brief"]
    assert brief["total_relevant_postings"] == 40
    assert brief["salary_stats"]["disclosed_count"] == 40
    assert brief["salary_stats"]["median_salary"] is not None
    skill_names = {s["skill"] for s in brief["skills"]}
    assert "PostgreSQL" in skill_names
    assert "Python" in skill_names

    md_res = client.get(f"/api/reports/{body['report_id']}/export?format=markdown", headers=headers)
    assert md_res.status_code == 200
    assert "Talent Market Intelligence Brief" in md_res.text

    overview_res = client.get("/api/dashboard/overview", headers=headers)
    assert overview_res.status_code == 200
    assert overview_res.json()["active_reports_count"] == 1


def test_scenario_2_ambiguous_request_pauses_and_resumes_same_thread(tmp_path: Path) -> None:
    client = _create_test_client(tmp_path, total_jobs=35, include_salary=True)
    headers = _auth_headers(client)
    start_res = client.post(
        "/api/research/start",
        json={
            "job_role": "Engineer",
            "location": "Texas",
            "seniority": "Mid-Level",
            "work_arrangement": "Any",
            "currency": "USD",
            "target_postings": 35,
        },
        headers=headers,
    )
    assert start_res.status_code == 200
    start_body = start_res.json()
    assert start_body["status"] == "awaiting_clarification"
    assert start_body["clarification"] is not None
    questions = start_body["clarification"]["questions"]
    assert len(questions) >= 1

    thread_id = start_body["thread_id"]
    answers = {}
    for q in questions:
        if q["field_name"] == "job_role":
            answers[q["id"]] = "Software Engineer"
        elif q["field_name"] == "location":
            answers[q["id"]] = "Austin, TX"
        else:
            answers[q["id"]] = q["options"][0]["value"] if q["options"] else "Mid-Level"

    resume_res = client.post(
        f"/api/research/{thread_id}/resume?wait=true",
        json={"answers": answers},
        headers=headers,
    )
    assert resume_res.status_code == 200
    resume_body = resume_res.json()
    assert resume_body["thread_id"] == thread_id
    assert resume_body["status"] == "completed"
    assert resume_body["report_id"] is not None

    report_res = client.get(f"/api/reports/{resume_body['report_id']}", headers=headers)
    assert report_res.status_code == 200
    brief = report_res.json()["brief"]
    assert brief["job_role"] == "Software Engineer"
    assert brief["location"] == "Austin, TX"
    assert brief["run_notes"]["clarifications_applied"]


def test_broadening_caps_at_max_two_retries(tmp_path: Path) -> None:
    client = _create_test_client(tmp_path, total_jobs=5, include_salary=False)
    headers = _auth_headers(client)
    res = client.post(
        "/api/research/start?wait=true",
        json={
            "job_role": "Embedded Kernel Specialist",
            "location": "Pune",
            "seniority": "Senior",
            "work_arrangement": "On-site",
            "currency": "INR",
            "target_postings": 100,
        },
        headers=headers,
    )
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "completed"
    brief = client.get(f"/api/reports/{body['report_id']}", headers=headers).json()["brief"]
    assert brief["run_notes"]["search_retries"] <= 2
    assert brief["salary_stats"]["disclosed_count"] == 0
    assert brief["salary_stats"]["confidence"] == "Low"


def test_large_dataset_batch_processing_over_200_postings(tmp_path: Path) -> None:
    client = _create_test_client(tmp_path, total_jobs=230, include_salary=True)
    headers = _auth_headers(client)
    res = client.post(
        "/api/research/start?wait=true",
        json={
            "job_role": "Data Analyst",
            "location": "Bengaluru",
            "seniority": "Mid-Level",
            "work_arrangement": "Any",
            "currency": "INR",
            "target_postings": 250,
        },
        headers=headers,
    )
    assert res.status_code == 200
    brief = client.get(f"/api/reports/{res.json()['report_id']}", headers=headers).json()["brief"]
    assert brief["total_relevant_postings"] == 230
    assert any("batches of 50" in note for note in brief["run_notes"]["limitations"])


def test_api_failure_handled_gracefully(tmp_path: Path) -> None:
    client = _create_test_client(tmp_path, total_jobs=0, fail_with_500=True)
    headers = _auth_headers(client)
    res = client.post(
        "/api/research/start?wait=true",
        json={
            "job_role": "Data Analyst",
            "location": "Bangalore",
            "currency": "INR",
        },
        headers=headers,
    )
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "completed"
    brief = client.get(f"/api/reports/{body['report_id']}", headers=headers).json()["brief"]
    assert brief["total_relevant_postings"] == 0
    assert brief["overall_confidence"] == "Low"
    assert len(brief["run_notes"]["api_errors"]) >= 1
