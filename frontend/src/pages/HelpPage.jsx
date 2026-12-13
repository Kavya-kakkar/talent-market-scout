import { Link } from 'react-router-dom'

export default function HelpPage() {
  return (
    <div className="max-w-[920px] mx-auto flex flex-col gap-gutter-lg">
      <header className="flex flex-col gap-1">
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          Help &amp; Documentation
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          How Talent Market Scout orchestrates LangGraph workflows, human-in-the-loop checkpoints, and evidence scoring.
        </p>
      </header>

      <section className="bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-3">
        <h2 className="font-title text-title-lg text-light-on-surface">LangGraph Workflow Pipeline</h2>
        <ol className="list-decimal pl-5 text-body-md text-light-on-surface-variant flex flex-col gap-2">
          <li>
            <strong className="font-title text-light-on-surface">Clarity Assessment &amp; HITL Pause:</strong>{' '}
            Broad briefs such as &quot;Engineer, Texas&quot; trigger LangGraph <code className="font-mono text-mono-sm">interrupt()</code> so you can narrow specialization and city before any API calls execute. Resuming sends <code className="font-mono text-mono-sm">Command(resume=...)</code> on the same thread ID.
          </li>
          <li>
            <strong className="font-title text-light-on-surface">Search Planning &amp; Broadening:</strong>{' '}
            Queries target the Adzuna Jobs API and automatically broaden up to 2 additional retries when relevant sample volume falls below target thresholds.
          </li>
          <li>
            <strong className="font-title text-light-on-surface">Deduplication &amp; Skill Normalization:</strong>{' '}
            Duplicate listings are removed by ID, URL, and title/employer/content signatures. Skills are counted at most once per posting and normalized across spelling variants (e.g., Postgres and PostgreSQL).
          </li>
          <li>
            <strong className="font-title text-light-on-surface">Batch Analysis (&gt;200 postings):</strong>{' '}
            Large result sets are analyzed in bounded batches so LLM enrichment never exceeds model context limits.
          </li>
        </ol>
      </section>

      <section className="bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-3">
        <h2 className="font-title text-title-lg text-light-on-surface">Confidence Thresholds</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md text-body-sm">
          <div className="p-3 rounded bg-light-success-container border border-light-outline-variant">
            <p className="font-title text-light-on-success-container">High Confidence</p>
            <p className="text-light-on-success-container mt-1">
              Volume: &ge;50 postings &amp; &ge;15 employers. Salary: &ge;25 disclosed postings &amp; &ge;30% disclosure rate.
            </p>
          </div>
          <div className="p-3 rounded bg-light-warning-container border border-light-outline-variant">
            <p className="font-title text-light-on-warning-container">Medium Confidence</p>
            <p className="text-light-on-warning-container mt-1">
              Volume: &ge;15 postings &amp; &ge;5 employers. Salary: &ge;10 disclosed postings &amp; &ge;15% disclosure rate.
            </p>
          </div>
          <div className="p-3 rounded bg-light-error-container border border-light-outline-variant">
            <p className="font-title text-light-on-error-container">Low Confidence</p>
            <p className="text-light-on-error-container mt-1">
              Below medium thresholds. Displayed with explicit evidence warnings; percentiles are directional only.
            </p>
          </div>
        </div>
        <div className="pt-2">
          <Link
            to="/search"
            className="inline-flex items-center px-gutter-md py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-95"
          >
            Launch a Market Search
          </Link>
        </div>
      </section>
    </div>
  )
}
