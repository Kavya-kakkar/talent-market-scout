# Talent Market Scout

An AI-powered Talent Market Scout platform built with **FastAPI**, **LangGraph**, **LangChain**, **Pydantic v2**, and **React + Tailwind CSS v4 + Recharts**.

## Features

- **Hiring Request Intake & Validation**: Structured intake for job role, hiring location, seniority level, work arrangement (`Any`, `Remote`, `Hybrid`, `On-site`), employment type, currency, target postings (`10–500`), and additional requirements.
- **Human-in-the-Loop Clarification (`interrupt` / `Command(resume=...)`)**: Automatically detects ambiguous briefs (such as `Engineer, Texas`), pauses graph execution on a persisted `MemorySaver` checkpoint, collects targeted clarifications in the UI, and resumes the exact same `thread_id`.
- **LangGraph Search & Broadening Pipeline**: Real-time stage tracking over Server-Sent Events (`SSE`) with automatic polling fallback, deduplication across ID/URL/content signatures, and progressive search broadening capped at **2 retries** (max 3 total attempts).
- **Evidence-Backed Market Intelligence**:
  - **Compensation Benchmarks**: Min, P25, Median, P75, Max, salary disclosure rate, predicted-salary exclusion, and explicit `High` / `Medium` / `Low` confidence thresholds.
  - **Skills Intelligence**: Regex + optional batched LLM extraction (`>200` postings processed in chunks of 50), spelling variant normalization (e.g., `Postgres` / `PostgreSQL` merged under `PostgreSQL`), counted **at most once per posting**.
  - **Hiring Demand & Employers**: Top hiring companies, posting recency distribution, hiring outlook (`Favourable`, `Competitive`, `Hard to fill`), and structured JSON + Markdown brief export.

## Project Structure

```text
Talent-market-scout/
├── backend/
│   ├── app/
│   │   ├── graph/
│   │   │   ├── nodes.py
│   │   │   ├── routing.py
│   │   │   ├── state.py
│   │   │   └── workflow.py
│   │   ├── schemas/
│   │   │   ├── market_brief.py
│   │   │   ├── profile.py
│   │   │   └── request.py
│   │   ├── services/
│   │   │   ├── analysis.py
│   │   │   ├── auth.py
│   │   │   ├── llm.py
│   │   │   ├── report.py
│   │   │   ├── skills.py
│   │   │   └── store.py
│   │   ├── tools/
│   │   │   └── adzuna.py
│   │   ├── config.py
│   │   └── main.py
│   ├── tests/
│   │   ├── test_adzuna.py
│   │   ├── test_analysis.py
│   │   ├── test_graph_and_api.py
│   │   └── test_profile_and_auth.py
│   ├── .env.example
│   ├── .gitignore
│   └── requirements.txt
├── frontend/
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── styles/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── .gitignore
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.js
├── .env.example
├── .gitignore
├── README.md
└── samples/
    ├── README.md
    ├── run_1_clear_request/
    │   ├── market_brief.json
    │   ├── market_brief.md
    │   ├── request.json
    │   └── run_status.json
    └── run_2_ambiguous_request/
        ├── clarification.json
        ├── market_brief.json
        ├── market_brief.md
        ├── request.json
        └── run_status.json
```

## Architecture & LangGraph Workflow

1. **`intake_request`**: Normalizes the `HiringRequest` and initializes stages and telemetry.
2. **`validate_clarity`**: Evaluates whether role specialization and geography are specific enough using `ChatOpenAI` structured output (with deterministic heuristic fallback).
3. **`clarify_request`** *(conditional)*: Calls `langgraph.types.interrupt(...)` to pause execution and return clarification questions; resumes on `Command(resume=answers)` with the same `thread_id`.
4. **`plan_search`**: Generates Adzuna country code, primary query, and up to 2 broadened query tiers.
5. **`fetch_jobs`**: Executes async paginated Adzuna API calls with bounded concurrency, timeouts, rate-limit backoff (`429`), and per-run query deduplication.
6. **`deduplicate_jobs`**: Removes duplicate postings by Adzuna ID, canonical URL, `(title, company, location)` signature, and description fingerprint.
7. **`broaden_search`** *(conditional)*: Loops back to `fetch_jobs` when relevant postings are below threshold, capped strictly at 2 retries.
8. **`analyze_market`**: Computes demand, employers, recency, compensation quartiles, normalized skills (batched in chunks of 50 when `>200` postings), and evidence-based confidence levels.
9. **`generate_brief`**: Synthesizes `MarketBrief` via Pydantic structured output and stores both JSON and rendered Markdown.

## Environment Variables

A combined template is also provided at the repository root (`.env.example`).

### Backend (`backend/.env`)

Copy `backend/.env.example` to `backend/.env`:

- `OPENAI_API_KEY`: OpenAI API key for clarity validation, search planning, batch skill extraction, and brief synthesis.
- `OPENAI_MODEL`: OpenAI model name (default `gpt-4o-mini`).
- `ADZUNA_APP_ID`: Adzuna Jobs API application ID.
- `ADZUNA_APP_KEY`: Adzuna Jobs API application key.
- `AUTH_SECRET_KEY`: HMAC secret used to sign JWT access tokens (auto-generated and persisted locally if left blank).
- `AUTH_TOKEN_TTL_HOURS`: Access token lifetime in hours (default `24`).
- `CORS_ORIGINS`: Comma-separated allowed origins (default `http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173`).
- `REQUEST_TIMEOUT_SECONDS`: HTTP client timeout in seconds (default `15`).
- `REPORTS_STORE_PATH`: Persistence JSON file path (default `data/reports_store.json`).

### Frontend (`frontend/.env`)

Copy `frontend/.env.example` to `frontend/.env` if running on a custom API host:

- `VITE_API_BASE_URL`: Backend URL (optional in dev; Vite proxies `/api` to `http://127.0.0.1:8000` by default).

## Running the Application

### 1. Start the Backend API

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### 2. Start the Frontend Dev Server

```bash
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173` in your browser.

### 3. Production Frontend Build

```bash
cd frontend
npm run build
```

## Testing

Run the backend unit and integration test suite:

```bash
python -m pytest backend/tests -v
```

## Sample Runs (`samples/`)

The `samples/` directory contains 2 captured end-to-end LangGraph runs against live Adzuna and OpenAI responses:

- **`samples/run_1_clear_request/`**: Clear brief (`Data Analyst, Bangalore`) that skips clarification and exports `market_brief.json` and `market_brief.md`.
- **`samples/run_2_ambiguous_request/`**: Ambiguous brief (`Engineer, Texas`) that pauses on `interrupt()`, records the 2 clarifying questions and answers in `clarification.json`, resumes the same `thread_id`, and exports `market_brief.json` and `market_brief.md`.

## API Endpoints

- `GET /api/health` — Backend health and credential readiness flags.
- `GET /api/auth/session` — Validates Bearer JWT and returns active session status and profile.
- `POST /api/auth/register` — Registers a new user account, hashes the password (PBKDF2-HMAC-SHA256), and issues a signed JWT.
- `POST /api/auth/login` — Authenticates workspace credentials (`kavya@talentmarketscout.ai` / `Scout@2026` seeded for demo) and issues a signed JWT.
- `POST /api/auth/logout` — Revokes the active JWT token (`jti`) on the backend.
- `POST /api/auth/change-password` — Validates current password and updates the salted password hash (requires authentication).
- `GET /api/profile` — Returns persisted user profile, preferences, and account timestamps (requires authentication).
- `PUT /api/profile` — Validates and persists updates to personal details and account preferences (requires authentication).
- `POST /api/research/start` — Starts a new LangGraph research run (`awaiting_clarification` or `running`).
- `POST /api/research/{thread_id}/resume` — Resumes a paused thread via `Command(resume=...)`.
- `GET /api/research` — Lists all research threads.
- `GET /api/research/{thread_id}` — Returns full run state, stages, telemetry, and activity log.
- `GET /api/research/{thread_id}/stream` — Server-Sent Events (`SSE`) stream for live execution updates.
- `GET /api/dashboard/overview` — Aggregated overview KPIs, recent reports, skills, and activity.
- `GET /api/reports` — Lists completed reports with search/role/location/outlook/date filters.
- `GET /api/reports/{report_id}` — Returns full `MarketBrief` JSON and rendered Markdown brief.
- `GET /api/reports/{report_id}/export?format=json|markdown` — Downloads `.json` or `.md` brief file.
- `GET /api/intelligence/skills` — Cross-market skill rankings and hub comparison table.
- `GET /api/intelligence/salaries` — Cross-market salary ranges, disclosure rates, seniority tiers, and employer comparisons.
