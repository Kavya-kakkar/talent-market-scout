# Talent Market Scout Agent — Technical Write-Up

## Architecture

Talent Market Scout is a React/Vite client served by a FastAPI backend. React collects hiring criteria, shows workflow state in real time through Server-Sent Events (with polling fallback), and displays or exports completed reports. FastAPI validates request and response contracts with Pydantic, including `HiringRequest`, normalized job postings, clarification payloads, and the final `MarketBrief`.

The research workflow is a LangGraph `StateGraph` over a typed `ScoutGraphState`. The implemented path is intake → clarity validation → search planning → Adzuna retrieval → relevance filtering and deduplication → optional broadening → market analysis → brief generation. Conditional routes send ambiguous briefs to clarification and low-coverage searches to a maximum of two broadened query tiers. Adzuna results are asynchronously paginated, normalized, and analysed for compensation, skills, employer demand, recency, and confidence. Completed briefs are persisted as structured JSON; Markdown is rendered from the validated model for report viewing and export.

```mermaid
flowchart LR
  UI[React UI] --> API[FastAPI + Pydantic]
  API --> G[LangGraph StateGraph]
  G --> C{Brief clear?}
  C -- No --> H[interrupt: clarification]
  H --> G
  C -- Yes --> A[Adzuna Jobs API]
  A --> D[Deduplicate and analyse]
  D --> L[Structured LLM strategy]
  L --> R[MarketBrief JSON / Markdown]
```

`ChatOpenAI` supplies structured output for clarity assessment, search planning, large-sample skill extraction, and strategy synthesis. Pydantic models constrain these outputs, while deterministic analysis remains responsible for the evidence-backed calculations and confidence levels.

## Human-in-the-Loop

The clarity node determines whether the requested role and location are sufficiently specific. When clarification is required, `clarify_request` packages targeted questions in a validated `ClarificationPayload` and calls `interrupt(payload.model_dump())`. The runner detects the LangGraph interruption, marks the run `awaiting_clarification`, and exposes the questions and original `thread_id` through the FastAPI research endpoint.

The React clarification screen loads the paused run, presents options and optional custom input, validates required responses, and posts an answer map to `POST /api/research/{thread_id}/resume`. The backend verifies that the thread exists and is in the expected state, then executes `Command(resume=answers)` with the same graph configuration and `thread_id`. The paused node applies the answers to a new `HiringRequest` and continues into search planning; it does not start a new workflow.

## Failure Modes

Adzuna failures are handled explicitly. Missing credentials and authentication errors are fatal; timeouts, network failures, and 5xx responses are retried twice with backoff. HTTP 429 honours `Retry-After` when valid, otherwise uses backoff, and records a rate-limit error. Invalid JSON and non-success responses are captured as API errors. Fatal provider failures route to analysis so the system returns a low-evidence report with recorded limitations rather than fabricating results.

For insufficient results, the graph compares relevant unique postings with `min(30, max(15, target_postings / 3))`, then tries up to two planned broadening tiers before producing a report from the observed sample. Duplicates are removed by external ID, canonical URL, title/company/location signature, and description fingerprint; a token-based relevance filter removes off-target postings. Ambiguous briefs pause for user clarification rather than silently expanding their scope.

LLM calls use structured Pydantic output. If a structured call fails or returns unusable output, the clarity, search-planning, and strategy paths use deterministic fallbacks; a failed skill-extraction batch contributes no LLM annotations. This preserves workflow completion while making confidence and source limitations visible in the report.

## What's Next

The primary production upgrade is replacing the current in-memory `MemorySaver` with durable LangGraph checkpointing, allowing interrupted or paused threads to survive process restarts. Relevance should evolve from token matching to hybrid semantic and rule-based ranking with calibrated, explainable scores. Additional job APIs and cross-source entity resolution would improve coverage while preventing duplicate employer postings.

A versioned evaluation suite should add fixed hiring requests and posting fixtures, quality metrics for clarification and search plans, relevance and skill-extraction checks, and report-grounding regression tests. Finally, production monitoring should include structured logs, traces, provider latency/error and rate-limit dashboards, alerting, and data-quality signals for sparse samples and salary-disclosure drift.