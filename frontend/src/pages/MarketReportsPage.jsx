import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { FileText, Plus, Search } from 'lucide-react'
import EmptyState from '../components/EmptyState.jsx'
import ErrorAlert from '../components/ErrorAlert.jsx'
import { LoadingSkeleton } from '../components/LoadingSkeleton.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { api } from '../services/api.js'
import { formatCurrency, formatFormattedDate, getOutlookVariant } from '../utils/format.js'

const PAGE_SIZE = 8

export default function MarketReportsPage() {
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [searchTerm, setSearchTerm] = useState('')
  const [locationFilter, setLocationFilter] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [outlookFilter, setOutlookFilter] = useState('')
  const [daysFilter, setDaysFilter] = useState('')
  const [page, setPage] = useState(1)

  const loadReports = useCallback(async (signal) => {
    setLoading(true)
    setError('')
    try {
      const result = await api.listReports({}, signal)
      setReports(result || [])
    } catch (err) {
      if (err.name !== 'AbortError') {
        setError(err.message || 'Unable to load market reports.')
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    loadReports(controller.signal)
    return () => controller.abort()
  }, [loadReports])

  const uniqueLocations = useMemo(
    () => Array.from(new Set(reports.map((r) => r.location))).sort(),
    [reports]
  )
  const uniqueRoles = useMemo(
    () => Array.from(new Set(reports.map((r) => r.job_role))).sort(),
    [reports]
  )

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    const daysNum = daysFilter ? Number(daysFilter) : null
    const now = Date.now()
    return reports.filter((item) => {
      if (q) {
        const hay = `${item.report_name} ${item.job_role} ${item.location} ${item.seniority}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      if (locationFilter && item.location !== locationFilter) return false
      if (roleFilter && item.job_role !== roleFilter) return false
      if (outlookFilter && item.hiring_outlook !== outlookFilter) return false
      if (daysNum) {
        const createdMs = new Date(item.created_at).getTime()
        if (!Number.isNaN(createdMs) && now - createdMs > daysNum * 86400000) return false
      }
      return true
    })
  }, [reports, searchTerm, locationFilter, roleFilter, outlookFilter, daysFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pagedReports = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  const resetFilters = () => {
    setSearchTerm('')
    setLocationFilter('')
    setRoleFilter('')
    setOutlookFilter('')
    setDaysFilter('')
    setPage(1)
  }

  if (loading && reports.length === 0) {
    return (
      <div className="max-w-[1120px] mx-auto">
        <LoadingSkeleton cards={3} />
      </div>
    )
  }

  return (
    <div className="max-w-[1120px] mx-auto flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-light-on-surface">Market Reports</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Search, filter, and revisit completed talent market intelligence briefs.
          </p>
        </div>
        <Link
          to="/search"
          className="inline-flex items-center justify-center gap-2 px-gutter-md py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-95 transition-opacity shadow-sm"
        >
          <Plus className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          <span>New Market Search</span>
        </Link>
      </header>

      <ErrorAlert message={error} onRetry={() => loadReports()} />

      <section
        aria-label="Filter reports"
        className="bg-light-surface border border-light-outline-variant rounded-md p-gutter-md shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center"
      >
        <div className="lg:col-span-4 relative flex items-center">
          <Search
            className="w-4 h-4 text-light-on-surface-variant absolute left-3 pointer-events-none"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value)
              setPage(1)
            }}
            placeholder="Search report name or role..."
            aria-label="Search reports"
            className="w-full rounded border border-light-outline-variant bg-light-surface pl-9 pr-3 py-2 font-body text-body-sm text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
          />
        </div>
        <div className="lg:col-span-2">
          <select
            value={locationFilter}
            onChange={(e) => {
              setLocationFilter(e.target.value)
              setPage(1)
            }}
            aria-label="Filter by location"
            className="w-full rounded border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
          >
            <option value="">All Locations</option>
            {uniqueLocations.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        </div>
        <div className="lg:col-span-2">
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value)
              setPage(1)
            }}
            aria-label="Filter by job role"
            className="w-full rounded border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
          >
            <option value="">All Roles</option>
            {uniqueRoles.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
        <div className="lg:col-span-2">
          <select
            value={outlookFilter}
            onChange={(e) => {
              setOutlookFilter(e.target.value)
              setPage(1)
            }}
            aria-label="Filter by hiring outlook"
            className="w-full rounded border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
          >
            <option value="">All Outlooks</option>
            <option value="Favourable">Favourable</option>
            <option value="Competitive">Competitive</option>
            <option value="Hard to fill">Hard to fill</option>
          </select>
        </div>
        <div className="lg:col-span-2">
          <select
            value={daysFilter}
            onChange={(e) => {
              setDaysFilter(e.target.value)
              setPage(1)
            }}
            aria-label="Filter by date"
            className="w-full rounded border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
          >
            <option value="">All time</option>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
          </select>
        </div>
      </section>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={reports.length === 0 ? 'No market reports generated yet' : 'No matching market reports'}
          description={
            reports.length === 0
              ? 'Run your first AI market research search to generate an evidence-backed intelligence brief.'
              : 'Try clearing your filters or run a new AI market search for this role and location.'
          }
          actionLabel="Start New Search"
          actionTo="/search"
          secondaryActionLabel={reports.length > 0 ? 'Clear Filters' : undefined}
          onSecondaryAction={reports.length > 0 ? resetFilters : undefined}
        />
      ) : (
        <section className="bg-light-surface border border-light-outline-variant rounded-md overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                    Report Name
                  </th>
                  <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                    Job Role
                  </th>
                  <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                    Location
                  </th>
                  <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant text-right">
                    Postings
                  </th>
                  <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant text-right">
                    Median Salary
                  </th>
                  <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                    Hiring Outlook
                  </th>
                  <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                    Created
                  </th>
                  <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {pagedReports.map((item) => (
                  <tr
                    key={item.report_id}
                    className="hover:bg-light-surface-container-low transition-colors duration-state-change"
                  >
                    <td className="px-gutter-lg py-3.5 font-title text-title-md text-light-on-surface">
                      {item.report_name}
                    </td>
                    <td className="px-gutter-lg py-3.5 font-body text-body-md text-light-on-surface-variant">
                      {item.job_role}
                    </td>
                    <td className="px-gutter-lg py-3.5 font-body text-body-md text-light-on-surface-variant">
                      {item.location}
                    </td>
                    <td className="px-gutter-lg py-3.5 font-body text-body-md text-light-on-surface text-right tabular-nums">
                      {item.total_relevant_postings}
                    </td>
                    <td className="px-gutter-lg py-3.5 font-title text-title-md text-light-on-surface text-right tabular-nums">
                      {formatCurrency(item.median_salary, item.currency)}
                    </td>
                    <td className="px-gutter-lg py-3.5">
                      <StatusBadge
                        label={item.hiring_outlook}
                        variant={getOutlookVariant(item.hiring_outlook)}
                      />
                    </td>
                    <td className="px-gutter-lg py-3.5 font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      {formatFormattedDate(item.created_at)}
                    </td>
                    <td className="px-gutter-lg py-3.5 text-right">
                      <Link
                        to={`/reports/${item.report_id}`}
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

          <footer className="px-gutter-lg py-3 border-t border-light-outline-variant bg-light-surface-container-low flex flex-wrap items-center justify-between gap-2">
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              Showing {(currentPage - 1) * PAGE_SIZE + 1}–
              {Math.min(currentPage * PAGE_SIZE, filtered.length)} of {filtered.length} report
              {filtered.length === 1 ? '' : 's'}
            </span>
            <nav aria-label="Pagination" className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface text-light-on-surface-variant font-label text-label-md disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              {Array.from({ length: totalPages }).map((_, idx) => {
                const pageNum = idx + 1
                const active = pageNum === currentPage
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setPage(pageNum)}
                    aria-current={active ? 'page' : undefined}
                    className={`px-2.5 py-1 rounded font-label text-label-md tabular-nums ${
                      active
                        ? 'bg-light-primary text-light-on-primary'
                        : 'border border-light-outline-variant bg-light-surface text-light-on-surface hover:bg-light-surface-container'
                    }`}
                  >
                    {pageNum}
                  </button>
                )
              })}
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-light-surface-container"
              >
                Next
              </button>
            </nav>
          </footer>
        </section>
      )}
    </div>
  )
}
