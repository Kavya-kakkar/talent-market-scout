# Sample Agent Runs

Captured directly from live execution of `ResearchRunner` (`LangGraph StateGraph` + OpenAI + Adzuna Jobs API).

## Run 1: Clear Hiring Request (`samples/run_1_clear_request/`)
- **Input (`request.json`)**: `Data Analyst`, `Bangalore`, `Mid-Level`, `Hybrid`, `INR`
- **Clarification**: Skipped automatically (`None required`)
- **Result (`market_brief.json` / `market_brief.md`)**: **46 deduplicated postings** across **45 employers** (`rep_4d8cff3a17`), `58.7%` salary disclosure rate, median **₹9.50 LPA** (`High` salary confidence).

## Run 2: Ambiguous Hiring Request with Human-in-the-Loop (`samples/run_2_ambiguous_request/`)
- **Input (`request.json`)**: `Engineer`, `Texas`, `Mid-Level`, `Any`, `USD`
- **Clarifying Questions Asked (`clarification.json`)**: Paused via `langgraph.types.interrupt()` (`awaiting_clarification` on thread `thr_2dc0db267f10`) and asked:
  1. `clarify_role`: *"What specific type of engineer are you looking to hire?"* (answered: `Software Engineer`)
  2. `clarify_location`: *"Which specific city or metro area in Texas should we target?"* (answered: `Austin, TX`)
- **Result (`market_brief.json` / `market_brief.md`)**: Resumed the same thread with `Command(resume=answers)` and produced **48 deduplicated postings** across **32 employers** (`rep_fdc0536f68`), median **$130,125**, excluding 42 predicted-salary postings.
