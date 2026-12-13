import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, Check, Loader2, Pause } from 'lucide-react'
import ErrorAlert from '../components/ErrorAlert.jsx'
import { LoadingSkeleton } from '../components/LoadingSkeleton.jsx'
import { api } from '../services/api.js'

export default function ClarificationPage() {
  const { threadId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()

  const [run, setRun] = useState(location.state?.run || null)
  const [loading, setLoading] = useState(!location.state?.run)
  const [error, setError] = useState('')
  const [selectedOptions, setSelectedOptions] = useState({})
  const [customTexts, setCustomTexts] = useState({})
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    api
      .getResearchRun(threadId, controller.signal)
      .then((latest) => {
        setRun(latest)
        setLoading(false)
        if (latest.status === 'completed' && latest.report_id) {
          navigate(`/reports/${latest.report_id}`, { replace: true })
          return
        }
        if (latest.status === 'running') {
          navigate(`/workflow/${threadId}`, { replace: true })
          return
        }
        const defaults = {}
        const questions = latest.clarification?.questions || []
        questions.forEach((q) => {
          if (q.options && q.options.length > 0) {
            defaults[q.id] = q.options[0].value
          }
        })
        setSelectedOptions((prev) => (Object.keys(prev).length > 0 ? prev : defaults))
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Unable to load clarification session.')
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [threadId, navigate])

  if (loading && !run) {
    return (
      <div className="max-w-[920px] mx-auto">
        <LoadingSkeleton cards={3} />
      </div>
    )
  }

  const clarification = run?.clarification
  const questions = clarification?.questions || []

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')

    const answers = {}
    for (const q of questions) {
      const chosen = selectedOptions[q.id]
      const custom = (customTexts[q.id] || '').trim()
      const finalAnswer = chosen === '__custom__' || (!q.options?.length && custom) ? custom : chosen
      if (q.required && !finalAnswer) {
        setError(`Please provide an answer for: ${q.question}`)
        return
      }
      if (finalAnswer) {
        answers[q.id] = finalAnswer
      }
    }

    setSubmitting(true)
    try {
      await api.resumeResearch(threadId, answers)
      navigate(`/workflow/${threadId}`)
    } catch (err) {
      setError(err.message || 'Failed to submit clarification answers.')
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-[920px] mx-auto flex flex-col gap-gutter-lg">
      <nav
        aria-label="Research workflow stages"
        className="bg-light-surface border border-light-outline-variant rounded-md px-gutter-lg py-3 shadow-sm"
      >
        <ol className="flex flex-wrap items-center gap-2 text-label-md font-label">
          <li className="inline-flex items-center gap-1.5 text-light-on-success-container">
            <Check className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
            <span>Request Received</span>
          </li>
          <span className="text-slate-muted" aria-hidden="true">→</span>
          <li className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-light-warning-container text-light-on-warning-container">
            <span className="w-1.5 h-1.5 rounded-full bg-light-warning" />
            <span>Clarification</span>
          </li>
          <span className="text-slate-muted" aria-hidden="true">→</span>
          <li className="text-light-on-surface-variant">Search Planning</li>
          <span className="text-slate-muted" aria-hidden="true">→</span>
          <li className="text-light-on-surface-variant">Job Research</li>
          <span className="text-slate-muted" aria-hidden="true">→</span>
          <li className="text-light-on-surface-variant">Analysis</li>
          <span className="text-slate-muted" aria-hidden="true">→</span>
          <li className="text-light-on-surface-variant">Report</li>
        </ol>
      </nav>

      <header className="flex flex-wrap items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              role="status"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-warning-container text-light-on-warning-container font-label text-label-md"
            >
              <Pause className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
              <span>AI Agent · Needs your input</span>
            </span>
            {clarification?.original_request && (
              <span className="font-mono text-mono-sm text-light-on-surface-variant bg-light-surface-container px-2.5 py-1 rounded">
                Request: &quot;{clarification.original_request}&quot;
              </span>
            )}
          </div>
          <h1 className="font-headline text-headline-lg text-light-on-surface mt-1">
            Let&apos;s clarify your hiring requirements
          </h1>
        </div>
      </header>

      <ErrorAlert title="Clarification required" message={error} />

      <section className="bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex items-start gap-gutter-md">
        <div className="w-9 h-9 rounded bg-light-primary-container text-light-primary flex items-center justify-center shrink-0">
          <svg
            className="w-5 h-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" />
            <circle cx="12" cy="12" r="4" />
          </svg>
        </div>
        <div className="flex flex-col gap-1">
          <p className="font-body text-body-lg text-light-on-surface">
            {clarification?.reason ||
              'I need a little more information to make sure I research the right talent market.'}
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Your research is paused at a LangGraph checkpoint while waiting for your input.
          </p>
        </div>
      </section>

      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-lg">
        {questions.map((question, qIndex) => {
          const selectedValue = selectedOptions[question.id] || ''
          const hasOptions = question.options && question.options.length > 0

          return (
            <fieldset
              key={question.id}
              className="bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md"
            >
              <legend className="sr-only">{question.question}</legend>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-title text-title-lg text-light-on-surface">
                  {qIndex + 1}. {question.question}
                </h2>
                <span className="font-label text-label-md text-light-on-surface-variant shrink-0">
                  {question.required ? 'Required' : 'Optional'}
                </span>
              </div>

              {hasOptions && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {question.options.map((opt) => {
                    const isSelected = selectedValue === opt.value
                    return (
                      <label
                        key={opt.value}
                        className={`cursor-pointer rounded px-4 py-3 flex items-center justify-between transition-colors duration-state-change ${
                          isSelected
                            ? 'border-2 border-light-primary bg-light-primary-container'
                            : 'border border-light-outline-variant bg-light-surface hover:border-light-primary'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <input
                            type="radio"
                            name={question.id}
                            value={opt.value}
                            checked={isSelected}
                            onChange={() =>
                              setSelectedOptions((prev) => ({ ...prev, [question.id]: opt.value }))
                            }
                            className="text-light-primary focus:ring-light-primary"
                          />
                          <span
                            className={
                              isSelected
                                ? 'font-title text-title-md text-light-on-primary-container'
                                : 'font-body text-body-md text-light-on-surface'
                            }
                          >
                            {opt.label}
                          </span>
                        </span>
                      </label>
                    )
                  })}

                  {question.allow_custom_input && (
                    <label
                      className={`cursor-pointer rounded px-4 py-3 flex items-center justify-between transition-colors duration-state-change ${
                        selectedValue === '__custom__'
                          ? 'border-2 border-light-primary bg-light-primary-container'
                          : 'border border-light-outline-variant bg-light-surface hover:border-light-primary'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name={question.id}
                          value="__custom__"
                          checked={selectedValue === '__custom__'}
                          onChange={() =>
                            setSelectedOptions((prev) => ({ ...prev, [question.id]: '__custom__' }))
                          }
                          className="text-light-primary focus:ring-light-primary"
                        />
                        <span
                          className={
                            selectedValue === '__custom__'
                              ? 'font-title text-title-md text-light-on-primary-container'
                              : 'font-body text-body-md text-light-on-surface'
                          }
                        >
                          Other (specify)
                        </span>
                      </span>
                    </label>
                  )}
                </div>
              )}

              {(!hasOptions || (question.allow_custom_input && selectedValue === '__custom__')) && (
                <input
                  type="text"
                  value={customTexts[question.id] || ''}
                  onChange={(e) =>
                    setCustomTexts((prev) => ({ ...prev, [question.id]: e.target.value }))
                  }
                  placeholder="Enter your custom specification..."
                  className="w-full rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-slate-muted focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
              )}
            </fieldset>
          )
        })}

        <div className="flex flex-wrap items-center justify-between gap-gutter-md pt-2">
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Thread state saved · LangGraph checkpoint{' '}
            <span className="font-mono text-mono-sm text-light-on-surface">{threadId}</span>
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/search"
              className="inline-flex items-center justify-center px-gutter-md py-2.5 rounded bg-light-surface text-light-on-surface border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container transition-colors duration-state-change"
            >
              Back to Brief
            </Link>
            <button
              type="submit"
              disabled={submitting || questions.length === 0}
              className="inline-flex items-center justify-center gap-2 px-gutter-lg py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-95 disabled:opacity-60 transition-opacity duration-state-change shadow-sm"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : null}
              <span>
                {submitting ? 'Resuming Graph...' : 'Submit Answers & Resume Research'}
              </span>
              {!submitting && <ArrowRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
