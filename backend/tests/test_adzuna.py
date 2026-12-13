from __future__ import annotations

import sys
from pathlib import Path

import httpx
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.tools.adzuna import AdzunaClient, infer_country_code


def test_infer_country_code() -> None:
    assert infer_country_code("Bangalore, India", "INR") == "in"
    assert infer_country_code("Austin, Texas", "USD") == "us"
    assert infer_country_code("London", "GBP") == "gb"


@pytest.mark.asyncio
async def test_adzuna_missing_credentials_does_not_fabricate() -> None:
    client = AdzunaClient(app_id="", app_key="")
    res = await client.search_jobs("in", "Data Analyst", "Bengaluru")
    assert res.fatal_error is True
    assert res.postings == []
    assert len(res.errors) == 1


@pytest.mark.asyncio
async def test_adzuna_pagination_rate_limit_and_missing_fields() -> None:
    calls: list[str] = []
    rate_limit_hit = {"done": False}

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(str(request.url))
        if request.url.path.endswith("/search/1"):
            if not rate_limit_hit["done"]:
                rate_limit_hit["done"] = True
                return httpx.Response(429, headers={"Retry-After": "0.01"})
            results = [
                {
                    "id": f"job-{i}",
                    "title": "Data Analyst",
                    "company": {"display_name": f"Firm {i % 5}"},
                    "location": {"display_name": "Bengaluru"},
                    "description": "SQL, Python, Postgres",
                    "created": "2026-12-10T08:00:00Z",
                    "salary_min": 700000,
                    "salary_max": 900000,
                    "salary_is_predicted": "0",
                }
                for i in range(50)
            ]
            return httpx.Response(200, json={"count": 65, "results": results})
        if request.url.path.endswith("/search/2"):
            return httpx.Response(
                200,
                json={
                    "count": 65,
                    "results": [
                        {
                            "id": "job-sparse",
                            "title": "Junior Data Analyst",
                            "description": "Excel and Tableau",
                        }
                    ],
                },
            )
        return httpx.Response(404)

    transport = httpx.MockTransport(handler)
    client = AdzunaClient(app_id="test_id", app_key="test_key", transport=transport)
    seen: set[tuple[str, str, str, int]] = set()
    res = await client.search_jobs(
        country_code="in",
        what="Data Analyst",
        where="Bengaluru",
        target_postings=65,
        seen_query_keys=seen,
    )
    assert res.fatal_error is False
    assert res.rate_limited is True
    assert len(res.postings) == 51
    assert res.postings[-1].company == "Undisclosed Employer"

    res_duplicate = await client.search_jobs(
        country_code="in",
        what="Data Analyst",
        where="Bengaluru",
        target_postings=65,
        seen_query_keys=seen,
    )
    assert len(res_duplicate.postings) == 0
