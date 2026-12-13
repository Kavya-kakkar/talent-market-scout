import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, Briefcase, DollarSign, FileText, MapPin, Plus } from 'lucide-react'
import DemandTrendChart from '../components/DemandTrendChart.jsx'
import EmptyState from '../components/EmptyState.jsx'
import ErrorAlert from '../components/ErrorAlert.jsx'
import KpiCard from '../components/KpiCard.jsx'
import { LoadingSkeleton } from '../components/LoadingSkeleton.jsx'
import SkillsBarList from '../components/SkillsBarList.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { api } from '../services/api.js'
import { useProfile } from '../context/ProfileContext.jsx'
import { formatCurrency, formatRelativeDate, getInitials, getOutlookVariant } from '../utils/format.js'

const ACTIVITY_DOT = {
  success: 'bg-light-success',
  warning: 'bg-light-warning',
  error: 'bg-light-error',
  info: 'bg-light-primary',
}

export default function OverviewDashboardPage() {
  const { profile } = useProfile()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notifOpen, setNotifOpen] = useState(false)

  const displayName = profile?.full_name || 'Kavya'
  const firstName = displayName.trim().split(/\s+/)[0] || 'Kavya'
  const designation = profile?.job_title || 'AI Research Analyst'
  const initials = getInitials(displayName)

  const loadOverview = useCallback(async (signal) => {
    setLoading(true)
    setError('')
    try {
      const response = await api.getDashboardOverview(signal)
      setData(response)
    } catch (err) {
      if (err.name !== 'AbortError') {
        setError(err.message || 'Unable to load dashboard overview.')
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    loadOverview(controller.signal)
    return () => controller.abort()
  }, [loadOverview])

  if (loading && !data) {
    return (
      <div className="max-w-[1120px] mx-auto">
        <LoadingSkeleton cards={4} />
      </div>
    )
  }

  const reports = data?.recent_reports || []
  const topSkills = data?.top_skills || []
  const demandTrend = data?.demand_trend || []
  const recentActivity = data?.recent_activity || []

  return (
    <div className="max-w-[1120px] mx-auto flex flex-col gap-gutter-xl">
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Good morning, {firstName}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Understand talent markets. Make smarter hiring decisions.
          </p>
        </div>
        <div className="flex items-center gap-3 relative">
          <Link
            to="/search"
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-95 transition-opacity duration-state-change shadow-sm"
          >
            <Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            <span>New Market Search</span>
          </Link>
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Notifications"
            aria-expanded={notifOpen}
            className="relative inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container hover:text-light-on-surface transition-colors duration-state-change"
          >
            <Bell className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            {recentActivity.length > 0 && (
              <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-light-primary" />
            )}
          </button>
          {notifOpen && (
            <div className="absolute right-0 top-12 w-72 bg-light-surface border border-light-outline-variant rounded-md shadow-lg p-3 z-30 flex flex-col gap-2">
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-2">
                <span className="font-title text-title-md text-light-on-surface">Recent Agent Events</span>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  className="font-label text-label-md text-light-primary hover:underline"
                >
                  Close
                </button>
              </div>
              {recentActivity.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant py-2">
                  No agent events recorded yet.
                </p>
              ) : (
                recentActivity.slice(0, 4).map((item, idx) => (
                  <Link
                    key={`${item.thread_id}-${idx}`}
                    to={`/workflow/${item.thread_id}`}
                    onClick={() => setNotifOpen(false)}
                    className="p-2 rounded hover:bg-light-surface-container-low flex flex-col gap-0.5"
                  >
                    <span className="font-label text-label-lg text-light-on-surface">{item.title}</span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {item.subtitle} · {item.timestamp}
                    </span>
                  </Link>
                ))
              )}
            </div>
          )}
          <Link
            to="/profile"
            className="w-9 h-9 rounded-full bg-light-primary-container text-light-primary border border-light-outline-variant flex items-center justify-center font-title text-title-md hover:opacity-90 transition-opacity"
            title={`${displayName} · ${designation}`}
            aria-label="My Profile"
          >
            {initials}
          </Link>
        </div>
      </header>

      <ErrorAlert message={error} onRetry={() => loadOverview()} />

      <section aria-label="Key metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
        <KpiCard
          title="Total Job Postings Analyzed"
          value={(data?.total_postings_analyzed ?? 0).toLocaleString('en-US')}
          subtext={reports.length > 0 ? 'verified & deduplicated' : 'awaiting first run'}
          icon={Briefcase}
          iconClassName="bg-light-primary-container text-light-primary"
        />
        <KpiCard
          title="Markets Researched"
          value={data?.markets_researched ?? 0}
          subtext={
            data?.regions_count
              ? `across ${data.regions_count} currenc${data.regions_count === 1 ? 'y' : 'ies'}`
              : 'no active hubs yet'
          }
          icon={MapPin}
          iconClassName="bg-light-secondary-container text-light-on-secondary-container"
        />
        <KpiCard
          title="Average Salary Disclosed"
          value={`${data?.average_salary_disclosure_pct ?? 0}%`}
          subtext="of verified listings"
          icon={DollarSign}
          iconClassName="bg-light-success-container text-light-on-success-container"
        />
        <KpiCard
          title="Active Market Reports"
          value={data?.active_reports_count ?? 0}
          subtext={reports.length > 0 ? 'ready to share' : 'start a search'}
          icon={FileText}
          iconClassName="bg-light-primary-container text-light-primary"
        />
      </section>

      <section className="flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Recent Market Intelligence
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Completed AI research runs across active hiring markets.
            </p>
          </div>
          {reports.length > 0 && (
            <Link
              to="/reports"
              className="px-3 py-1.5 rounded bg-light-surface border border-light-outline-variant text-light-primary hover:bg-light-primary-container font-label text-label-md transition-colors duration-state-change"
            >
              View All Reports
            </Link>
          )}
        </div>

        {reports.length === 0 ? (
          <EmptyState
            title="No market searches conducted yet"
            description="Start a new market search to analyze real job postings, benchmark salaries, and evaluate hiring competition."
            actionLabel="Start First Market Search"
            actionTo="/search"
          />
        ) : (
          <div className="bg-light-surface border border-light-outline-variant rounded-md overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                      Job Role
                    </th>
                    <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                      Location
                    </th>
                    <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant text-right">
                      Postings Analyzed
                    </th>
                    <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant text-right">
                      Median Salary
                    </th>
                    <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                      Hiring Outlook
                    </th>
                    <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                      Last Updated
                    </th>
                    <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {reports.map((report) => (
                    <tr
                      key={report.report_id}
                      className="hover:bg-light-surface-container-low transition-colors duration-state-change"
                    >
                      <td className="px-gutter-lg py-3.5 font-title text-title-md text-light-on-surface">
                        {report.job_role}
                      </td>
                      <td className="px-gutter-lg py-3.5 font-body text-body-md text-light-on-surface-variant">
                        {report.location}
                      </td>
                      <td className="px-gutter-lg py-3.5 font-body text-body-md text-light-on-surface text-right tabular-nums">
                        {report.total_relevant_postings}
                      </td>
                      <td className="px-gutter-lg py-3.5 font-title text-title-md text-light-on-surface text-right tabular-nums">
                        {formatCurrency(report.median_salary, report.currency)}
                      </td>
                      <td className="px-gutter-lg py-3.5">
                        <StatusBadge
                          label={report.hiring_outlook}
                          variant={getOutlookVariant(report.hiring_outlook)}
                        />
                      </td>
                      <td className="px-gutter-lg py-3.5 font-body text-body-sm text-light-on-surface-variant tabular-nums">
                        {formatRelativeDate(report.created_at)}
                      </td>
                      <td className="px-gutter-lg py-3.5 text-right">
                        <Link
                          to={`/reports/${report.report_id}`}
                          className="font-label text-label-lg text-light-primary hover:underline"
                        >
                          View Report
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
        <article className="lg:col-span-5 bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md h-full">
          <header className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-title text-title-lg text-light-on-surface">Market Demand Trend</h3>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Posting recency across researched markets
              </p>
            </div>
            <span className="font-label text-label-md text-light-primary bg-light-primary-container px-2.5 py-1 rounded-full shrink-0">
              Last 30d
            </span>
          </header>
          <DemandTrendChart data={demandTrend} dataKey="postings" xKey="label" height={168} />
        </article>

        <article className="lg:col-span-4 bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md h-full">
          <header>
            <h3 className="font-title text-title-lg text-light-on-surface">Most Requested Skills</h3>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Frequency across active reports
            </p>
          </header>
          <SkillsBarList skills={topSkills} showCount={false} maxItems={5} />
        </article>

        <article className="lg:col-span-3 bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md h-full">
          <header>
            <h3 className="font-title text-title-lg text-light-on-surface">Recent Activity</h3>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Latest AI agent events
            </p>
          </header>
          {recentActivity.length === 0 ? (
            <p className="font-body text-body-sm text-light-on-surface-variant py-4">
              Agent events will appear here during live research runs.
            </p>
          ) : (
            <ol className="flex flex-col gap-3.5 border-l border-light-outline-variant pl-3.5 ml-1">
              {recentActivity.slice(0, 4).map((item, idx) => (
                <li key={`${item.thread_id}-${idx}`} className="relative">
                  <span
                    className={`absolute -left-[19px] top-1.5 w-2 h-2 rounded-full ${
                      ACTIVITY_DOT[item.level] || ACTIVITY_DOT.info
                    }`}
                  />
                  <Link to={`/workflow/${item.thread_id}`} className="block group">
                    <p className="font-label text-label-lg text-light-on-surface group-hover:text-light-primary transition-colors">
                      {item.title}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {item.subtitle} · {item.timestamp}
                    </p>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </article>
      </section>
    </div>
  )
}
