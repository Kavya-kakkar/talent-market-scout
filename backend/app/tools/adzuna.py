from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from typing import Any, Optional

import httpx

from app.config import get_settings
from app.schemas.request import NormalizedJobPosting

COUNTRY_CURRENCY_MAP: dict[str, str] = {
    "in": "INR",
    "us": "USD",
    "gb": "GBP",
    "au": "AUD",
    "ca": "CAD",
    "de": "EUR",
    "fr": "EUR",
    "nl": "EUR",
    "it": "EUR",
    "es": "EUR",
    "at": "EUR",
    "be": "EUR",
    "sg": "SGD",
    "ch": "CHF",
    "br": "BRL",
    "za": "ZAR",
    "nz": "NZD",
    "pl": "PLN",
    "mx": "MXN",
}

LOCATION_COUNTRY_HINTS: dict[str, str] = {
    "india": "in",
    "bengaluru": "in",
    "bangalore": "in",
    "hyderabad": "in",
    "pune": "in",
    "mumbai": "in",
    "chennai": "in",
    "delhi": "in",
    "new delhi": "in",
    "noida": "in",
    "gurugram": "in",
    "gurgaon": "in",
    "kolkata": "in",
    "ahmedabad": "in",
    "kochi": "in",
    "jaipur": "in",
    "united states": "us",
    "usa": "us",
    "u.s.": "us",
    "texas": "us",
    "austin": "us",
    "dallas": "us",
    "houston": "us",
    "san antonio": "us",
    "new york": "us",
    "nyc": "us",
    "san francisco": "us",
    "bay area": "us",
    "california": "us",
    "seattle": "us",
    "boston": "us",
    "chicago": "us",
    "atlanta": "us",
    "denver": "us",
    "florida": "us",
    "united kingdom": "gb",
    "uk": "gb",
    "london": "gb",
    "manchester": "gb",
    "birmingham": "gb",
    "edinburgh": "gb",
    "bristol": "gb",
    "canada": "ca",
    "toronto": "ca",
    "vancouver": "ca",
    "montreal": "ca",
    "ottawa": "ca",
    "australia": "au",
    "sydney": "au",
    "melbourne": "au",
    "brisbane": "au",
    "perth": "au",
    "germany": "de",
    "berlin": "de",
    "munich": "de",
    "frankfurt": "de",
    "hamburg": "de",
    "france": "fr",
    "paris": "fr",
    "lyon": "fr",
    "singapore": "sg",
    "netherlands": "nl",
    "amsterdam": "nl",
    "rotterdam": "nl",
    "brazil": "br",
    "sao paulo": "br",
    "south africa": "za",
    "cape town": "za",
    "johannesburg": "za",
    "new zealand": "nz",
    "auckland": "nz",
    "poland": "pl",
    "warsaw": "pl",
    "italy": "it",
    "milan": "it",
    "rome": "it",
    "spain": "es",
    "madrid": "es",
    "barcelona": "es",
    "switzerland": "ch",
    "zurich": "ch",
    "mexico": "mx",
    "belgium": "be",
    "brussels": "be",
    "austria": "at",
    "vienna": "at",
}


def infer_country_code(location: str, preferred_currency: str = "USD") -> str:
    normalized = (location or "").strip().lower()
    for hint, code in LOCATION_COUNTRY_HINTS.items():
        if hint in normalized:
            return code
    currency_upper = (preferred_currency or "").strip().upper()
    if currency_upper == "INR":
        return "in"
    if currency_upper == "GBP":
        return "gb"
    if currency_upper == "AUD":
        return "au"
    if currency_upper == "CAD":
        return "ca"
    if currency_upper == "SGD":
        return "sg"
    return "us"


def _safe_float(value: Any) -> Optional[float]:
    if value is None or value == "":
        return None
    try:
        parsed = float(value)
        if parsed <= 0:
            return None
        return parsed
    except (TypeError, ValueError):
        return None


def _is_predicted_flag(value: Any) -> bool:
    if isinstance(value, bool):
        return value
    return str(value).strip().lower() in {"1", "true", "yes"}


def normalize_adzuna_item(item: dict[str, Any], country_code: str) -> Optional[NormalizedJobPosting]:
    if not isinstance(item, dict):
        return None
    title = str(item.get("title") or "").strip()
    if not title:
        return None
    company_obj = item.get("company")
    company = ""
    if isinstance(company_obj, dict):
        company = str(company_obj.get("display_name") or "").strip()
    elif isinstance(company_obj, str):
        company = company_obj.strip()
    if not company:
        company = "Undisclosed Employer"

    loc_obj = item.get("location")
    location = ""
    if isinstance(loc_obj, dict):
        location = str(loc_obj.get("display_name") or "").strip()
    elif isinstance(loc_obj, str):
        location = loc_obj.strip()

    category_obj = item.get("category")
    category = None
    if isinstance(category_obj, dict):
        cat_label = str(category_obj.get("label") or "").strip()
        category = cat_label or None

    raw_id = str(item.get("id") or "").strip()
    if not raw_id:
        raw_id = f"{title.lower()}::{company.lower()}::{location.lower()}"

    return NormalizedJobPosting(
        external_id=raw_id,
        title=title,
        company=company,
        location=location or "Unspecified",
        description=str(item.get("description") or "").strip(),
        created=str(item.get("created") or "").strip() or None,
        redirect_url=str(item.get("redirect_url") or "").strip() or None,
        category=category,
        contract_type=str(item.get("contract_type") or "").strip() or None,
        contract_time=str(item.get("contract_time") or "").strip() or None,
        salary_min=_safe_float(item.get("salary_min")),
        salary_max=_safe_float(item.get("salary_max")),
        salary_is_predicted=_is_predicted_flag(item.get("salary_is_predicted")),
        source_currency=COUNTRY_CURRENCY_MAP.get(country_code, "USD"),
        source_country=country_code,
    )


@dataclass
class AdzunaSearchResult:
    postings: list[NormalizedJobPosting] = field(default_factory=list)
    total_count_reported: int = 0
    pages_fetched: int = 0
    errors: list[str] = field(default_factory=list)
    fatal_error: bool = False
    rate_limited: bool = False


class AdzunaClient:
    BASE_URL = "https://api.adzuna.com/v1/api/jobs"

    def __init__(
        self,
        app_id: Optional[str] = None,
        app_key: Optional[str] = None,
        timeout_seconds: Optional[float] = None,
        transport: Optional[httpx.AsyncBaseTransport] = None,
    ) -> None:
        settings = get_settings()
        self.app_id = (app_id if app_id is not None else settings.adzuna_app_id).strip()
        self.app_key = (app_key if app_key is not None else settings.adzuna_app_key).strip()
        self.timeout_seconds = timeout_seconds if timeout_seconds is not None else settings.request_timeout_seconds
        self.transport = transport

    @property
    def is_configured(self) -> bool:
        return bool(self.app_id and self.app_key)

    async def _fetch_page(
        self,
        client: httpx.AsyncClient,
        country_code: str,
        page: int,
        what: str,
        where: str,
        results_per_page: int,
        full_time: Optional[bool] = None,
        contract: Optional[bool] = None,
    ) -> tuple[list[NormalizedJobPosting], int, Optional[str], bool, bool]:
        url = f"{self.BASE_URL}/{country_code}/search/{page}"
        params: dict[str, Any] = {
            "app_id": self.app_id,
            "app_key": self.app_key,
            "results_per_page": results_per_page,
            "what": what,
            "content-type": "application/json",
        }
        if where:
            params["where"] = where
        if full_time is True:
            params["full_time"] = 1
        if contract is True:
            params["contract"] = 1

        max_http_retries = 2
        rate_limited = False
        for attempt in range(max_http_retries + 1):
            try:
                response = await client.get(url, params=params)
            except httpx.TimeoutException:
                if attempt < max_http_retries:
                    await asyncio.sleep(0.4 * (2 ** attempt))
                    continue
                return [], 0, f"Adzuna API request timed out on page {page}.", False, rate_limited
            except httpx.HTTPError as exc:
                if attempt < max_http_retries:
                    await asyncio.sleep(0.4 * (2 ** attempt))
                    continue
                return [], 0, f"Adzuna API connection error on page {page}: {exc}", False, rate_limited

            if response.status_code in {401, 403}:
                return [], 0, f"Adzuna API authentication failed (HTTP {response.status_code}). Check ADZUNA_APP_ID and ADZUNA_APP_KEY.", True, rate_limited

            if response.status_code == 429:
                rate_limited = True
                if attempt < max_http_retries:
                    retry_after_raw = response.headers.get("Retry-After", "")
                    try:
                        wait_seconds = min(5.0, max(0.25, float(retry_after_raw)))
                    except (TypeError, ValueError):
                        wait_seconds = 0.75 * (2 ** attempt)
                    await asyncio.sleep(wait_seconds)
                    continue
                return [], 0, "Adzuna API rate limit exceeded (HTTP 429).", False, True

            if response.status_code >= 500:
                if attempt < max_http_retries:
                    await asyncio.sleep(0.5 * (2 ** attempt))
                    continue
                return [], 0, f"Adzuna API server error (HTTP {response.status_code}).", False, rate_limited

            if response.status_code >= 400:
                return [], 0, f"Adzuna API rejected query (HTTP {response.status_code}).", False, rate_limited

            try:
                payload = response.json()
            except ValueError:
                return [], 0, f"Adzuna API returned invalid JSON on page {page}.", False, rate_limited

            raw_results = payload.get("results") or []
            if not isinstance(raw_results, list):
                raw_results = []
            normalized: list[NormalizedJobPosting] = []
            for item in raw_results:
                posting = normalize_adzuna_item(item, country_code)
                if posting is not None:
                    normalized.append(posting)
            total_count = int(payload.get("count") or 0) if str(payload.get("count") or "").isdigit() else len(normalized)
            return normalized, total_count, None, False, rate_limited

        return [], 0, "Adzuna API failed after retries.", False, rate_limited

    async def search_jobs(
        self,
        country_code: str,
        what: str,
        where: str = "",
        target_postings: int = 100,
        full_time: Optional[bool] = None,
        contract: Optional[bool] = None,
        seen_query_keys: Optional[set[tuple[str, str, str, int]]] = None,
    ) -> AdzunaSearchResult:
        if not self.is_configured:
            return AdzunaSearchResult(
                errors=[
                    "Adzuna API credentials (ADZUNA_APP_ID and ADZUNA_APP_KEY) are not configured in environment variables."
                ],
                fatal_error=True,
            )

        results_per_page = 50
        max_pages = max(1, min(6, (target_postings + results_per_page - 1) // results_per_page))
        cache_keys = seen_query_keys if seen_query_keys is not None else set()

        timeout = httpx.Timeout(
            connect=min(5.0, self.timeout_seconds),
            read=self.timeout_seconds,
            write=5.0,
            pool=5.0,
        )
        client_kwargs: dict[str, Any] = {"timeout": timeout}
        if self.transport is not None:
            client_kwargs["transport"] = self.transport

        result = AdzunaSearchResult()
        async with httpx.AsyncClient(**client_kwargs) as client:
            first_key = (country_code, what.lower(), where.lower(), 1)
            if first_key not in cache_keys:
                cache_keys.add(first_key)
                p1_posts, total_reported, err, fatal, rl = await self._fetch_page(
                    client,
                    country_code,
                    1,
                    what,
                    where,
                    results_per_page,
                    full_time=full_time,
                    contract=contract,
                )
                result.pages_fetched += 1
                result.total_count_reported = max(result.total_count_reported, total_reported)
                if rl:
                    result.rate_limited = True
                if err:
                    result.errors.append(err)
                if fatal:
                    result.fatal_error = True
                    return result
                result.postings.extend(p1_posts)
                if len(p1_posts) < results_per_page:
                    return result
            else:
                total_reported = target_postings

            available_pages = max(1, min(max_pages, (max(total_reported, len(result.postings)) + results_per_page - 1) // results_per_page))
            remaining_pages = [p for p in range(2, available_pages + 1) if (country_code, what.lower(), where.lower(), p) not in cache_keys]
            if not remaining_pages:
                return result

            for p in remaining_pages:
                cache_keys.add((country_code, what.lower(), where.lower(), p))

            semaphore = asyncio.Semaphore(3)

            async def guarded_fetch(page_num: int) -> tuple[list[NormalizedJobPosting], int, Optional[str], bool, bool]:
                async with semaphore:
                    return await self._fetch_page(
                        client,
                        country_code,
                        page_num,
                        what,
                        where,
                        results_per_page,
                        full_time=full_time,
                        contract=contract,
                    )

            page_outputs = await asyncio.gather(*(guarded_fetch(p) for p in remaining_pages))
            for posts, reported, err, fatal, rl in page_outputs:
                result.pages_fetched += 1
                result.total_count_reported = max(result.total_count_reported, reported)
                if rl:
                    result.rate_limited = True
                if err:
                    result.errors.append(err)
                if fatal:
                    result.fatal_error = True
                result.postings.extend(posts)

        return result
