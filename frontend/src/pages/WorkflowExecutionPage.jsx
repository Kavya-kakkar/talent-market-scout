import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Check, ChevronDown, Database, Terminal, X } from 'lucide-react'
import EmptyState from '../components/EmptyState.jsx'
import ErrorAlert from '../components/ErrorAlert.jsx'
import { LoadingSkeleton } from '../components/LoadingSkeleton.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { useResearchRun } from '../hooks/useResearchRun.js'
import { api } from '../services/api.js'
import { formatRelativeDate } from '../utils/format.js'

function StageBadge({ status }) {
  if (status === 'completed') return <StatusBadge label="Completed" variant="success" showDot={false} />
  if (status === 'in_progress') return <StatusBadge label="In Progress" variant="primary" showDot={false} />
  if (status === 'skipped') return <StatusBadge label="Skipped" variant="neutral" showDot={false} />
  if (status === 'failed') return <StatusBadge label="Failed" variant="error" showDot={false} />
  return <StatusBadge label="Pending" variant="neutral" showDot={false} />
}

function StageMarker({ status, index }) {
  if (status === 'completed') {
    return (
      <span className="w-6 h-6 rounded-full bg-light-success-container text-light-on-success-container flex items-center justify-center shrink-0 mt-0.5">
        <Check className="w-3.5 h-3.5" strokeWidth={2.25} />
      </span>
    )
  }
  if (status === 'in_progress') {
    return (
      <span className="w-6 h-6 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shrink-0 mt-0.5">
        <span className="w-2 h-2 rounded-full bg-light-on-primary animate-pulse" />
      </span>
    )
  }
  if (status === 'failed') {
    return (
      <span className="w-6 h-6 rounded-full bg-light-error-container text-light-on-error-container flex items-center justify-center shrink-0 mt-0.5">
        <X className="w-3.5 h-3.5" strokeWidth={2.25} />
      </span>
    )
  }
  return (
    <span className="w-6 h-6 rounded-full bg-light-surface-container text-light-on-surface-variant border border-light-outline-variant flex items-center justify-center shrink-0 mt-0.5 font-mono text-mono-sm">
      {index + 1}
    </span>
  )
}

function RunHistoryList() {
  const [runs, setRuns] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    api
      .listResearchRuns(controller.signal)
      .then((res) => {
        setRuns(res || [])
        setLoading(false)
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Unable to load search history.')
          setLoading(false)
        }
      })
    return () => controller.abort()
  }, [])

  if (loading) {
    return (
      <div className="max-w-[1040px] mx-auto">
        <LoadingSkeleton cards={2} />
      </div>
    )
  }

  return (
    <div className="max-w-[1040px] mx-auto flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-light-on-surface">Search History</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Inspect active and completed LangGraph research runs and checkpoints.
          </p>
        </div>
        <Link
          to="/search"
          className="px-gutter-md py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-95"
        >
          New Market Search
        </Link>
      </header>

      <ErrorAlert message={error} />

      {runs.length === 0 ? (
        <EmptyState
          title="No workflow runs recorded yet"
          description="Launch a new market search to track LangGraph stages, deduplication, and search retries live."
          actionLabel="Start New Search"
          actionTo="/search"
        />
      ) : (
        <div className="bg-light-surface border border-light-outline-variant rounded-md overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">Role &amp; Location</th>
                  <th className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">Thread ID</th>
                  <th className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">Status</th>
                  <th className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant text-right">Postings</th>
                  <th className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">Updated</th>
                  <th className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {runs.map((item) => {
                  const req = item.clarified_request || item.request
                  const badgeVariant =
                    item.status === 'completed'
                      ? 'success'
                      : item.status === 'awaiting_clarification'
                        ? 'warning'
                        : item.status === 'failed'
                          ? 'error'
                          : 'primary'
                  return (
                    <tr key={item.thread_id} className="hover:bg-light-surface-container-low">
                      <td className="px-gutter-lg py-3.5 font-title text-title-md text-light-on-surface">
                        {req?.job_role} — {req?.location}
                      </td>
                      <td className="px-gutter-lg py-3.5 font-mono text-mono-sm text-light-on-surface-variant">
                        {item.thread_id}
                      </td>
                      <td className="px-gutter-lg py-3.5">
                        <StatusBadge label={item.status.replace('_', ' ')} variant={badgeVariant} />
                      </td>
                      <td className="px-gutter-lg py-3.5 text-right tabular-nums font-body text-body-md">
                        {item.telemetry?.relevant_postings ?? 0}
                      </td>
                      <td className="px-gutter-lg py-3.5 font-body text-body-sm text-light-on-surface-variant">
                        {formatRelativeDate(item.updated_at)}
                      </td>
                      <td className="px-gutter-lg py-3.5 text-right flex justify-end gap-3">
                        {item.status === 'awaiting_clarification' && (
                          <Link
                            to={`/clarification/${item.thread_id}`}
                            className="font-label text-label-lg text-light-warning hover:underline"
                          >
                            Clarify
                          </Link>
                        )}
                        <Link
                          to={`/workflow/${item.thread_id}`}
                          className="font-label text-label-lg text-light-primary hover:underline"
                        >
                          Pipeline
                        </Link>
                        {item.report_id && (
                          <Link
                            to={`/reports/${item.report_id}`}
                            className="font-label text-label-lg text-light-primary hover:underline"
                          >
                            Report
                          </Link>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

export default function WorkflowExecutionPage() {
  const { threadId } = useParams()
  const navigate = useNavigate()
  const [logExpanded, setLogExpanded] = useState(true)
  const { run, loading, error } = useResearchRun(threadId)

  useEffect(() => {
    if (run?.status === 'awaiting_clarification' && threadId) {
      navigate(`/clarification/${threadId}`, { replace: true, state: { run } })
    }
  }, [run, threadId, navigate])

  if (!threadId) {
    return <RunHistoryList />
  }

  if (loading && !run) {
    return (
      <div className="max-w-[1040px] mx-auto">
        <LoadingSkeleton cards={4} />
      </div>
    )
  }

  if (error && !run) {
    return (
      <div className="max-w-[1040px] mx-auto">
        <ErrorAlert title="Workflow unavailable" message={error} />
      </div>
    )
  }

  const req = run?.clarified_request || run?.request
  const telemetry = run?.telemetry || {}
  const stages = run?.stages || []
  const activityLog = run?.activity_log || []
  const isCompleted = run?.status === 'completed'
  const isFailed = run?.status === 'failed'

  const statusBadgeVariant = isCompleted ? 'success' : isFailed ? 'error' : 'primary'
  const statusLabel = isCompleted
    ? 'Completed · LangGraph'
    : isFailed
      ? 'Failed · LangGraph'
      : 'Running · LangGraph'

  const clarificationText =
    telemetry.clarification_status === 'resolved'
      ? 'Resumed after input'
      : telemetry.clarification_status === 'awaiting_input'
        ? 'Awaiting input'
        : 'Skipped (clear brief)'

  return (
    <div className="max-w-[1040px] mx-auto flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              {isCompleted
                ? 'Market research completed'
                : isFailed
                  ? 'Market research interrupted'
                  : 'Market research in progress'}
            </h1>
            <StatusBadge label={statusLabel} variant={statusBadgeVariant} />
          </div>
          {req && (
            <p className="font-body text-body-md text-light-on-surface-variant">
              Our AI agent is gathering and analysing real job market data for{' '}
              <strong className="font-title text-light-on-surface">
                {req.job_role} — {req.location} ({req.seniority})
              </strong>
              .
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface border border-light-outline-variant font-label text-label-md text-light-on-surface-variant">
            <Database className="w-3.5 h-3.5 text-light-primary" strokeWidth={1.75} aria-hidden="true" />
            <span>Source: {telemetry.data_source || 'Adzuna Jobs API'}</span>
          </span>
          {run?.report_id && (
            <Link
              to={`/reports/${run.report_id}`}
              className="px-3.5 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-95 transition-opacity"
            >
              View Market Brief
            </Link>
          )}
        </div>
      </header>

      <ErrorAlert message={run?.error || error} />

      <section className="bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-title text-title-md text-light-on-surface">
              Current Operation:
            </span>
            <span className="font-body text-body-md text-light-on-surface-variant">
              {run?.current_operation}
            </span>
          </div>
          <span className="font-mono text-mono-sm text-light-primary bg-light-primary-container px-2.5 py-0.5 rounded tabular-nums">
            Attempt {Math.max(1, telemetry.search_attempt || 1)} of {telemetry.max_attempts || 3}
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-light-surface-container overflow-hidden relative">
          {isCompleted ? (
            <div className="h-full w-full rounded-full bg-light-success" />
          ) : isFailed ? (
            <div className="h-full w-full rounded-full bg-light-error" />
          ) : (
            <div className="h-full w-2/5 rounded-full bg-light-primary progress-indeterminate" />
          )}
        </div>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        <article className="bg-light-surface border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Total Postings Fetched
          </span>
          <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            {telemetry.total_fetched ?? 0}
          </span>
        </article>
        <article className="bg-light-surface border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Relevant Postings
          </span>
          <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            {telemetry.relevant_postings ?? 0}
          </span>
        </article>
        <article className="bg-light-surface border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Duplicates Removed
          </span>
          <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            {telemetry.duplicates_removed ?? 0}
          </span>
        </article>
        <article className="bg-light-surface border border-light-outline-variant rounded-md p-gutter-md shadow-sm flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Human Clarification
          </span>
          <span className="font-title text-title-md text-light-on-success-container inline-flex items-center gap-1.5 mt-1">
            <Check className="w-4 h-4" strokeWidth={2} />
            <span>{clarificationText}</span>
          </span>
        </article>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <section className="lg:col-span-5 bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <h2 className="font-title text-title-lg text-light-on-surface">
            Agent Execution Pipeline
          </h2>
          <ol className="flex flex-col gap-4">
            {stages.map((stage, idx) => (
              <li key={stage.key} className="flex items-start gap-3">
                <StageMarker status={stage.status} index={idx} />
                <div className="flex-1 flex items-center justify-between gap-2">
                  <div>
                    <p
                      className={`font-title text-title-md ${
                        stage.status === 'in_progress'
                          ? 'text-light-primary'
                          : 'text-light-on-surface'
                      }`}
                    >
                      {stage.label}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {stage.description}
                    </p>
                  </div>
                  <StageBadge status={stage.status} />
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="lg:col-span-7 bg-light-surface border border-light-outline-variant rounded-md shadow-sm overflow-hidden">
          <button
            type="button"
            onClick={() => setLogExpanded((prev) => !prev)}
            aria-expanded={logExpanded}
            className="w-full px-gutter-lg py-4 flex items-center justify-between border-b border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container transition-colors duration-state-change"
          >
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-light-primary" strokeWidth={1.75} aria-hidden="true" />
              <h2 className="font-title text-title-lg text-light-on-surface">Agent Activity Log</h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant">
                {activityLog.length} event{activityLog.length === 1 ? '' : 's'}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-light-on-surface-variant transition-transform ${
                  logExpanded ? 'rotate-180' : ''
                }`}
              />
            </div>
          </button>
          {logExpanded && (
            <div className="p-gutter-lg flex flex-col gap-3">
              {activityLog.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Waiting for LangGraph node transitions...
                </p>
              ) : (
                activityLog.map((evt, idx) => (
                  <div
                    key={`${evt.timestamp}-${idx}`}
                    className={`flex items-start gap-3 ${
                      idx < activityLog.length - 1 ? 'pb-3 border-b border-light-outline-variant' : ''
                    }`}
                  >
                    <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums shrink-0">
                      {evt.timestamp}
                    </span>
                    <div className="flex flex-col gap-0.5">
                      <p
                        className={`font-title text-title-md ${
                          evt.level === 'warning'
                            ? 'text-light-on-warning-container'
                            : evt.level === 'error'
                              ? 'text-light-error'
                              : 'text-light-on-surface'
                        }`}
                      >
                        {evt.title}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {evt.detail}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
