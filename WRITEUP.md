# Talent Market Scout Agent — Technical Write-Up

## Architecture

Talent Market Scout pairs a React/Vite client with a FastAPI backend. React submits hiring criteria, receives Server-Sent Event status updates (with polling fallback), and renders or exports reports. FastAPI uses Pydantic to validate the `HiringRequest`, normalized postings, clarification payloads, and final `MarketBrief` response.

Research runs in a LangGraph `StateGraph` over a typed `ScoutGraphState`: intake → clarity validation → search plan → Adzuna retrieval → relevance filtering and deduplication → optional broadening → analysis → brief generation. Underfilled searches use at most two broadened query tiers. The custom asynchronous `AdzunaClient` paginates and normalizes API results; it is called directly by graph nodes. The current implementation does **not** wrap the jobs API as a LangChain `@tool` or use `bind_tools()`.

```mermaid
flowchart LR
  UI[React UI] --> API[FastAPI + Pydantic]
  API --> G[LangGraph StateGraph]
  G --> C{Brief clear?}
  C -- No --> H[interrupt: clarification]
  H --> G
  C -- Yes --> A[Adzuna API]
  A --> D[Deduplicate and analyse]
  D --> L[Structured LLM strategy]
  L --> R[MarketBrief JSON / Markdown]
```

`ChatOpenAI` produces Pydantic-structured clarity, search-plan, skill, and strategy outputs. Deterministic analysis calculates annualized salary benchmarks—P25, median, P75, minimum, maximum, and disclosure rate—from explicit (not predicted) salaries. Skill extraction normalizes aliases such as Postgres/PostgreSQL and Power BI/PowerBI to canonical names; a set ensures each skill is counted at most once per posting. When more than 200 postings are retained, LLM skill extraction runs in batches of 50; otherwise the regex-based extraction remains available. The validated brief is persisted as JSON and rendered as Markdown for display/export.

## Human-in-the-Loop

The clarity node identifies broad roles or geographies. It creates a validated `ClarificationPayload` and pauses execution with `interrupt(payload.model_dump())`. The runner detects that LangGraph interruption, marks the run `awaiting_clarification`, and returns the questions and original `thread_id` through FastAPI.

The React clarification screen displays options and permitted custom input, validates required answers, and posts the answer map to `POST /api/research/{thread_id}/resume`. The backend confirms the thread is awaiting input, then calls `Command(resume=answers)` with the same configuration and `thread_id`. The paused node applies the answers to a new `HiringRequest` and continues into planning rather than creating a separate run.

The repository includes two captured executions. `samples/run_1_clear_request/` shows a clear Data Analyst/Bangalore request that bypasses clarification and produces 46 deduplicated postings. `samples/run_2_ambiguous_request/` shows Engineer/Texas paused for role and location input, resumed on the same thread as Software Engineer/Austin, TX, and completed with 48 deduplicated postings.

## Failure Modes

The Adzuna client treats missing credentials and 401/403 responses as fatal. Timeouts, network errors, and 5xx responses retry twice with backoff; HTTP 429 honours a valid `Retry-After` value or backs off and records a rate-limit error. Invalid JSON and other unsuccessful responses are retained as API errors. A fatal provider failure still routes to analysis so the result is a low-evidence brief with limitations, not fabricated listings.

The graph compares coverage against `min(30, max(15, target_postings / 3))`, broadens twice at most, and then reports on the observed sample. It removes duplicates by external ID, canonical URL, title/company/location signature, and description fingerprint. Structured LLM failures fall back to deterministic clarity, search planning, or strategy logic; a failed skill batch adds no LLM annotations.

Hiring outlook is constrained to **Favourable**, **Competitive**, or **Hard to fill**. Competitive requires at least 25 employers and either 80 postings or 35% posted in seven days; Hard to fill applies to zero postings or fewer than 25 postings across at least 10 employers; remaining cases are Favourable. Salary confidence is High at ≥25 disclosed salaries and ≥30% disclosure, Medium at ≥10 and ≥15%, otherwise Low. Volume and skills confidence is High at ≥50 postings and ≥15 employers, Medium at ≥15 and ≥5, otherwise Low; overall confidence is High only when volume and salary are both High, Medium when volume is High/Medium or both are at least Medium, and Low otherwise.

## What's Next

Replace the in-memory `MemorySaver` with durable LangGraph checkpointing so in-flight and paused runs survive restarts. If LLM-directed tool calling is required, expose the existing Adzuna client through a LangChain `@tool` and use `bind_tools()`; this is not a current capability. Improve relevance from token matching to calibrated hybrid semantic/rule ranking, add job providers plus cross-source entity resolution, and introduce versioned evaluation fixtures for clarification, relevance, skills, and report grounding. Production monitoring should add structured logs, traces, provider latency/error and rate-limit dashboards, alerting, and sparse-sample/salary-disclosure quality signals.
