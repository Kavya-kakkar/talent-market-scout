import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Check, Code2, Download, Eye, FileText, Share2 } from 'lucide-react'
import BriefExportModal from '../components/BriefExportModal.jsx'
import DemandTrendChart from '../components/DemandTrendChart.jsx'
import ErrorAlert from '../components/ErrorAlert.jsx'
import KpiCard from '../components/KpiCard.jsx'
import { LoadingSkeleton } from '../components/LoadingSkeleton.jsx'
import SalaryRangeChart from '../components/SalaryRangeChart.jsx'
import SkillsBarList from '../components/SkillsBarList.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { api } from '../services/api.js'
import {
  downloadTextFile,
  formatCurrency,
  formatFormattedDate,
  getConfidenceVariant,
  getOutlookVariant,
} from '../utils/format.js'

export default function MarketIntelligenceReportPage() {
  const { reportId } = useParams()
  const [brief, setBrief] = useState(null)
  const [markdown, setMarkdown] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [shareCopied, setShareCopied] = useState(false)

  const loadReport = useCallback(async (signal) => {
    setLoading(true)
    setError('')
    try {
      const response = await api.getReport(reportId, signal)
      setBrief(response.brief)
      setMarkdown(response.markdown || '')
    } catch (err) {
      if (err.name !== 'AbortError') {
        setError(err.message || 'Unable to load market intelligence report.')
      }
    } finally {
      setLoading(false)
    }
  }, [reportId])

  useEffect(() => {
    const controller = new AbortController()
    loadReport(controller.signal)
    return () => controller.abort()
  }, [loadReport])

  const handleDownload = async (format) => {
    try {
      const exported = await api.downloadReportExport(brief.report_id, format)
      downloadTextFile(exported.filename, exported.content, exported.mimeType)
    } catch (err) {
      setError(err.message || 'Export failed.')
    }
  }

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setShareCopied(true)
      setTimeout(() => setShareCopied(false), 1800)
    } catch {
      setShareCopied(false)
    }
  }

  if (loading && !brief) {
    return (
      <div className="max-w-[1120px] mx-auto">
        <LoadingSkeleton cards={4} />
      </div>
    )
  }

  if (error && !brief) {
    return (
      <div className="max-w-[1120px] mx-auto">
        <ErrorAlert title="Report unavailable" message={error} onRetry={() => loadReport()} />
      </div>
    )
  }

  if (!brief) return null

  const salary = brief.salary_stats || {}
  const notes = brief.run_notes || {}
  const strategy = brief.strategy || {}
  const overallVariant = getConfidenceVariant(brief.overall_confidence)
  const salaryVariant = getConfidenceVariant(salary.confidence)
  const outlookVariant = getOutlookVariant(brief.hiring_outlook)

  return (
    <div className="max-w-[1120px] mx-auto flex flex-col gap-gutter-xl">
      <header className="flex flex-wrap items-start justify-between gap-gutter-md pb-gutter-lg border-b border-light-outline-variant">
        <div className="flex flex-col gap-2">
          <span className="font-label text-label-sm text-light-primary uppercase tracking-wider">
            Talent Market Intelligence
          </span>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            {brief.job_role} — {brief.location}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-body-sm text-light-on-surface-variant">
            <span className="px-2.5 py-0.5 rounded bg-light-surface border border-light-outline-variant font-label text-label-md text-light-on-surface">
              Generated {formatFormattedDate(brief.created_at)}
            </span>
            <span className="px-2.5 py-0.5 rounded bg-light-surface border border-light-outline-variant font-label text-label-md text-light-on-surface">
              {brief.location}
            </span>
            <span className="px-2.5 py-0.5 rounded bg-light-surface border border-light-outline-variant font-label text-label-md text-light-on-surface">
              {brief.seniority}
            </span>
            <span className="px-2.5 py-0.5 rounded bg-light-surface border border-light-outline-variant font-label text-label-md text-light-on-surface">
              {brief.work_arrangement}
            </span>
            <span className="px-2.5 py-0.5 rounded bg-light-surface border border-light-outline-variant font-label text-label-md text-light-on-surface tabular-nums">
              {brief.total_relevant_postings} postings analysed
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 no-print">
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-surface border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container transition-colors duration-state-change"
          >
            <Eye className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            <span>View JSON / Markdown</span>
          </button>
          <button
            type="button"
            onClick={() => handleDownload('markdown')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-surface border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container transition-colors duration-state-change"
          >
            <FileText className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Export Markdown</span>
          </button>
          <button
            type="button"
            onClick={() => handleDownload('json')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-surface border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container transition-colors duration-state-change"
          >
            <Code2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Download JSON</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-surface border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container transition-colors duration-state-change"
          >
            <Download className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Print PDF</span>
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-95 transition-opacity shadow-sm"
          >
            {shareCopied ? (
              <Check className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Share2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{shareCopied ? 'Link Copied' : 'Share Report'}</span>
          </button>
        </div>
      </header>

      <ErrorAlert message={error} />

      {notes.api_errors && notes.api_errors.length > 0 && (
        <ErrorAlert
          title="Data provider warning"
          message={notes.api_errors.join(' ')}
        />
      )}

      <section className="bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-headline text-headline-md text-light-on-surface">Executive Summary</h2>
          <StatusBadge
            label={`${brief.overall_confidence} Confidence · ${brief.total_relevant_postings} postings`}
            variant={overallVariant}
            showDot={false}
          />
        </div>
        <p className="font-body text-body-md text-light-on-surface-variant leading-relaxed">
          {strategy.executive_summary}
        </p>
      </section>

      <section aria-labelledby="sec-a" className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <h2 id="sec-a" className="font-headline text-headline-md text-light-on-surface">
            Market Overview
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
          <KpiCard
            title="Total Relevant Job Postings"
            value={brief.total_relevant_postings}
          />
          <KpiCard
            title="Unique Hiring Companies"
            value={brief.unique_employers_count}
          />
          <KpiCard
            title="Salary Disclosure Rate"
            value={`${salary.disclosure_pct ?? 0}%`}
          />
          <KpiCard
            title="Median Annual Salary"
            value={formatCurrency(salary.median_salary, salary.currency)}
            valueClassName="text-light-primary"
          />
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
        <article className="lg:col-span-8 bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-lg h-full">
          <header className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Salary Intelligence ({salary.currency})
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Observed from {salary.disclosed_count} postings disclosing compensation ({salary.disclosure_pct}% disclosure rate).
              </p>
            </div>
            <StatusBadge
              label={`${salary.confidence} Confidence · ${salary.disclosed_count > 0 ? 'Observed' : 'Insufficient'}`}
              variant={salaryVariant}
              showDot={false}
            />
          </header>
          <SalaryRangeChart salaryStats={salary} />
        </article>

        <article className="lg:col-span-4 bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md h-full">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-headline-md text-light-on-surface">Hiring Outlook</h2>
              <StatusBadge label={brief.hiring_outlook} variant={outlookVariant} showDot={false} />
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {brief.hiring_outlook_rationale}
            </p>
            <div className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant text-body-sm text-light-on-surface-variant">
              <strong className="font-title text-light-on-surface">Evidence:</strong>{' '}
              {brief.hiring_outlook_evidence}
            </div>
          </div>
          <div className="pt-3 border-t border-light-outline-variant flex items-center justify-between text-label-md font-label">
            <span className="text-light-on-surface-variant">
              Scale: Favourable · Competitive · Hard to fill (Active:{' '}
              <strong className="text-light-on-surface">{brief.hiring_outlook}</strong>)
            </span>
          </div>
        </article>
      </section>

      <section className="bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-lg">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Most In-Demand Skills
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Spelling variations normalized (e.g., Postgres &amp; PostgreSQL merged under PostgreSQL; counted once per posting).
            </p>
          </div>
          <StatusBadge
            label={`${brief.overall_confidence} Confidence · ${brief.total_relevant_postings} postings`}
            variant={overallVariant}
            showDot={false}
          />
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          <div className="lg:col-span-6">
            <SkillsBarList skills={brief.skills} showCount numbered maxItems={10} />
          </div>
          <div className="lg:col-span-6 border border-light-outline-variant rounded overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th className="px-4 py-2.5 font-label text-label-md text-light-on-surface-variant">Rank</th>
                  <th className="px-4 py-2.5 font-label text-label-md text-light-on-surface-variant">Skill</th>
                  <th className="px-4 py-2.5 font-label text-label-md text-light-on-surface-variant text-right">Postings</th>
                  <th className="px-4 py-2.5 font-label text-label-md text-light-on-surface-variant text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant text-body-sm">
                {brief.skills.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-4 text-center text-light-on-surface-variant">
                      No skills extracted.
                    </td>
                  </tr>
                ) : (
                  brief.skills.slice(0, 10).map((sk) => (
                    <tr key={sk.skill}>
                      <td className="px-4 py-2 tabular-nums">#{sk.rank}</td>
                      <td className="px-4 py-2 font-title text-light-on-surface">{sk.skill}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{sk.posting_count}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{sk.share_pct}%</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
        <article className="lg:col-span-6 bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
          <header className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-title text-title-lg text-light-on-surface">
                Job Posting Trends Over Time
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Posting recency distribution (last 30 days)
              </p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-light-primary-container text-light-primary font-label text-label-md shrink-0 tabular-nums">
              {brief.recent_7d_pct}% in last 7d
            </span>
          </header>
          <DemandTrendChart
            data={brief.recency_distribution || []}
            dataKey="count"
            xKey="label"
            height={160}
          />
        </article>

        <article className="lg:col-span-6 bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-title text-title-lg text-light-on-surface">Top Hiring Employers</h2>
            <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
              {brief.unique_employers_count} unique employers
            </span>
          </header>
          <table className="w-full text-left border-collapse text-body-sm">
            <thead className="border-b border-light-outline-variant text-light-on-surface-variant font-label text-label-md">
              <tr>
                <th className="py-2">Company</th>
                <th className="py-2 text-right">Active Postings</th>
                <th className="py-2 text-right">Avg. Disclosed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {(brief.top_employers || []).length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-4 text-center text-light-on-surface-variant">
                    No named hiring employers in retrieved postings.
                  </td>
                </tr>
              ) : (
                brief.top_employers.map((emp) => (
                  <tr key={emp.company}>
                    <td className="py-2.5 font-title text-light-on-surface">{emp.company}</td>
                    <td className="py-2.5 text-right tabular-nums">{emp.posting_count}</td>
                    <td className="py-2.5 text-right tabular-nums">
                      {formatCurrency(emp.avg_disclosed_salary, emp.currency)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </article>
      </section>

      <section className="bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Recommended Hiring Strategy
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              AI-generated recommendations grounded in {brief.total_relevant_postings} {brief.location} listings.
            </p>
          </div>
          <StatusBadge
            label={`AI Recommendation · ${strategy.confidence} Confidence`}
            variant={getConfidenceVariant(strategy.confidence)}
            showDot={false}
          />
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
          <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Suggested Job Title
            </span>
            <span className="font-title text-title-lg text-light-on-surface">
              {strategy.recommended_job_title}
            </span>
          </div>
          <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Recommended Salary Band
            </span>
            <span className="font-title text-title-lg text-light-primary tabular-nums">
              {strategy.recommended_salary_band}
            </span>
          </div>
          <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Top Skills to Emphasize
            </span>
            <span className="font-body text-body-sm text-light-on-surface">
              {(strategy.top_skills_to_emphasize || []).join(', ') || 'No skills identified'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md pt-2">
          <div>
            <h3 className="font-title text-title-md text-light-on-surface mb-1.5">
              Suggested Job Description Priorities
            </h3>
            <ul className="list-disc pl-5 text-body-sm text-light-on-surface-variant flex flex-col gap-1">
              {(strategy.jd_priorities || []).map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="font-title text-title-md text-light-on-surface mb-1.5">
              Market Insights &amp; Observations
            </h3>
            <p className="text-body-sm text-light-on-surface-variant mb-2">
              {strategy.hiring_observations}
            </p>
            <ul className="list-disc pl-5 text-body-sm text-light-on-surface-variant flex flex-col gap-1">
              {(strategy.market_insights || []).map((ins, idx) => (
                <li key={idx}>{ins}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-start">
        <article className="lg:col-span-6 bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-3">
          <h2 className="font-title text-title-lg text-light-on-surface">Confidence &amp; Evidence</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            High = Strong evidence · Medium = Partial evidence · Low = Directional only
          </p>
          {(brief.confidence_evidence || []).map((ev, idx) => (
            <details
              key={ev.dimension}
              open={idx === 0}
              className="border border-light-outline-variant rounded p-3 bg-light-surface-container-low"
            >
              <summary className="cursor-pointer font-title text-title-md text-light-on-surface flex items-center justify-between gap-2">
                <span>
                  {ev.dimension} ({ev.sample_size} postings)
                </span>
                <StatusBadge label={ev.level} variant={getConfidenceVariant(ev.level)} showDot={false} />
              </summary>
              <p className="mt-2 text-body-sm text-light-on-surface-variant">{ev.evidence_summary}</p>
              <p className="mt-1 text-label-md font-label text-slate-muted">Rule: {ev.threshold_rule}</p>
            </details>
          ))}
        </article>

        <article className="lg:col-span-6 bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-3">
          <h2 className="font-title text-title-lg text-light-on-surface">Research Run Notes</h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-body-sm">
            <dt className="text-light-on-surface-variant">Original Request</dt>
            <dd className="font-title text-light-on-surface">{notes.original_request}</dd>
            <dt className="text-light-on-surface-variant">Clarifications</dt>
            <dd className="text-light-on-surface">
              {notes.clarifications_applied?.length
                ? notes.clarifications_applied.join(', ')
                : 'None required (brief complete)'}
            </dd>
            <dt className="text-light-on-surface-variant">Search Queries</dt>
            <dd className="font-mono text-mono-sm text-light-on-surface break-words">
              {notes.search_queries_executed?.length
                ? notes.search_queries_executed.join(' | ')
                : 'None executed'}
            </dd>
            <dt className="text-light-on-surface-variant">Fetched / Duplicates / Analysed</dt>
            <dd className="tabular-nums text-light-on-surface">
              {notes.total_fetched} / {notes.duplicates_removed} / {notes.relevant_postings}
            </dd>
            <dt className="text-light-on-surface-variant">Search Retries</dt>
            <dd className="tabular-nums text-light-on-surface">
              {notes.search_retries} retr{notes.search_retries === 1 ? 'y' : 'ies'}
            </dd>
            <dt className="text-light-on-surface-variant">Limitations &amp; Notes</dt>
            <dd className="text-light-on-surface-variant">
              {notes.limitations?.length ? notes.limitations.join(' ') : 'No material limitations flagged.'}
            </dd>
          </dl>
        </article>
      </section>

      <BriefExportModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        brief={brief}
        markdown={markdown}
      />
    </div>
  )
}
