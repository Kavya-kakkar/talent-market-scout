import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, DollarSign } from 'lucide-react'
import DemandTrendChart from '../components/DemandTrendChart.jsx'
import EmptyState from '../components/EmptyState.jsx'
import ErrorAlert from '../components/ErrorAlert.jsx'
import { LoadingSkeleton } from '../components/LoadingSkeleton.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { api } from '../services/api.js'
import { formatCurrency, formatShortCurrency, getConfidenceVariant } from '../utils/format.js'

export default function SalaryInsightsPage() {
  const [role, setRole] = useState('')
  const [location, setLocation] = useState('')
  const [currency, setCurrency] = useState('INR')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadSalaries = useCallback(async (signal) => {
    setLoading(true)
    setError('')
    try {
      const response = await api.getSalaryInsights({ role, location, currency }, signal)
      setData(response)
    } catch (err) {
      if (err.name !== 'AbortError') {
        setError(err.message || 'Unable to load salary insights.')
      }
    } finally {
      setLoading(false)
    }
  }, [role, location, currency])

  useEffect(() => {
    const controller = new AbortController()
    loadSalaries(controller.signal)
    return () => controller.abort()
  }, [loadSalaries])

  if (loading && !data) {
    return (
      <div className="max-w-[1120px] mx-auto">
        <LoadingSkeleton cards={3} />
      </div>
    )
  }

  const byLocation = data?.by_location || []
  const bySeniority = data?.by_seniority || []
  const byEmployer = data?.by_employer || []
  const disclosureData = data?.disclosure_by_report || []

  const maxLocP75 = Math.max(
    1,
    ...byLocation.map((r) => r.p75_salary || r.median_salary || 0)
  )

  return (
    <div className="max-w-[1120px] mx-auto flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-light-on-surface">Salary Insights</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Benchmark observed compensation by location, experience level, and employer.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            aria-label="Filter by job title"
            className="rounded border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
          >
            <option value="">All Job Roles</option>
            {(data?.available_roles || []).map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <select
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            aria-label="Filter by location"
            className="rounded border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
          >
            <option value="">All Researched Hubs</option>
            {(data?.available_locations || []).map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            aria-label="Preferred currency"
            className="rounded border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
          >
            <option value="INR">INR (₹ LPA)</option>
            <option value="USD">USD ($)</option>
            <option value="GBP">GBP (£)</option>
            <option value="EUR">EUR (€)</option>
          </select>
        </div>
      </header>

      <ErrorAlert message={error} onRetry={() => loadSalaries()} />

      {data?.low_data_warning && (
        <div
          role="alert"
          className="bg-light-warning-container border border-light-outline-variant rounded-md p-gutter-md flex items-start gap-3"
        >
          <AlertTriangle
            className="w-5 h-5 text-light-on-warning-container shrink-0 mt-0.5"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="flex flex-col gap-0.5">
            <h2 className="font-title text-title-md text-light-on-warning-container">
              Insufficient salary disclosure in current sample
            </h2>
            <p className="font-body text-body-sm text-light-on-warning-container">
              {data.low_data_message}
            </p>
          </div>
        </div>
      )}

      {byLocation.length === 0 ? (
        <EmptyState
          icon={DollarSign}
          title="No salary benchmarks collected yet"
          description="Complete a market search to populate observed P25, median, P75 bands, disclosure rates, and employer comparisons."
          actionLabel="Start New Search"
          actionTo="/search"
        />
      ) : (
        <>
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
            <article className="lg:col-span-7 bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md h-full">
              <header className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-title text-title-lg text-light-on-surface">
                    Salary Comparison by Location
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Observed median &amp; P25–P75 annual ranges ({currency})
                  </p>
                </div>
                <StatusBadge
                  label={`${data.overall_confidence} Confidence`}
                  variant={getConfidenceVariant(data.overall_confidence)}
                  showDot={false}
                />
              </header>
              <div className="flex flex-col gap-4">
                {byLocation.map((row) => {
                  const hasSal = row.median_salary !== null
                  const p25Pct = hasSal ? Math.max(4, Math.min(85, ((row.p25_salary || 0) / maxLocP75) * 90)) : 0
                  const p75Pct = hasSal ? Math.max(p25Pct + 6, Math.min(96, ((row.p75_salary || row.median_salary) / maxLocP75) * 90)) : 0
                  const medPct = hasSal ? Math.max(6, Math.min(94, (row.median_salary / maxLocP75) * 90)) : 0

                  return (
                    <div key={row.location} className="flex flex-col gap-1.5">
                      <div className="flex flex-wrap justify-between gap-2 text-body-sm">
                        <span className="font-title text-light-on-surface">{row.location}</span>
                        <span className="font-title text-light-primary tabular-nums">
                          {hasSal ? (
                            <>
                              Median {formatCurrency(row.median_salary, currency)}{' '}
                              <span className="font-body text-light-on-surface-variant">
                                (P25 {formatShortCurrency(row.p25_salary, currency)} – P75{' '}
                                {formatShortCurrency(row.p75_salary, currency)})
                              </span>
                            </>
                          ) : (
                            <span className="font-body text-light-on-surface-variant">
                              No disclosed salary ({row.total_postings} postings)
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="relative w-full h-3 rounded-full bg-light-surface-container">
                        {hasSal && (
                          <>
                            <div
                              className="absolute h-full rounded-full bg-light-secondary"
                              style={{ left: `${p25Pct}%`, width: `${Math.max(5, p75Pct - p25Pct)}%` }}
                            />
                            <div
                              className="absolute w-2 h-3 rounded-sm bg-light-primary"
                              style={{ left: `${medPct}%` }}
                            />
                          </>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </article>

            <article className="lg:col-span-5 bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md h-full">
              <header className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-title text-title-lg text-light-on-surface">
                    Salary Disclosure Rate
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    % of postings publishing pay bands per run
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-md tabular-nums">
                  {data.average_disclosure_pct}% Avg
                </span>
              </header>
              <DemandTrendChart
                data={disclosureData}
                dataKey="disclosure_pct"
                xKey="label"
                unitSuffix="%"
                height={160}
              />
            </article>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
            <article className="lg:col-span-6 bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <header>
                <h2 className="font-title text-title-lg text-light-on-surface">
                  Salary Ranges by Experience Level
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Annual base compensation across seniority tiers ({currency})
                </p>
              </header>
              <table className="w-full text-left border-collapse text-body-sm">
                <thead className="border-b border-light-outline-variant text-light-on-surface-variant font-label text-label-md">
                  <tr>
                    <th className="py-2">Level</th>
                    <th className="py-2 text-right">P25</th>
                    <th className="py-2 text-right">Median</th>
                    <th className="py-2 text-right">P75</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {bySeniority.map((row) => (
                    <tr key={row.seniority}>
                      <td className="py-2.5 font-title text-light-on-surface">{row.seniority}</td>
                      <td className="py-2.5 text-right tabular-nums">
                        {formatCurrency(row.p25_salary, currency)}
                      </td>
                      <td className="py-2.5 text-right font-title text-light-primary tabular-nums">
                        {formatCurrency(row.median_salary, currency)}
                      </td>
                      <td className="py-2.5 text-right tabular-nums">
                        {formatCurrency(row.p75_salary, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </article>

            <article className="lg:col-span-6 bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <header>
                <h2 className="font-title text-title-lg text-light-on-surface">
                  Employer Salary Comparisons
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Top hiring companies disclosing annual bands
                </p>
              </header>
              <table className="w-full text-left border-collapse text-body-sm">
                <thead className="border-b border-light-outline-variant text-light-on-surface-variant font-label text-label-md">
                  <tr>
                    <th className="py-2">Employer</th>
                    <th className="py-2 text-right">Disclosed Roles</th>
                    <th className="py-2 text-right">Avg. Band</th>
                    <th className="py-2 text-right">vs. Market</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {byEmployer.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-4 text-center text-light-on-surface-variant">
                        No employer-level disclosed salary data available yet.
                      </td>
                    </tr>
                  ) : (
                    byEmployer.map((emp) => (
                      <tr key={emp.company}>
                        <td className="py-2.5 font-title text-light-on-surface">{emp.company}</td>
                        <td className="py-2.5 text-right tabular-nums">{emp.disclosed_roles}</td>
                        <td className="py-2.5 text-right tabular-nums">
                          {formatCurrency(emp.median_salary, currency)}
                        </td>
                        <td
                          className={`py-2.5 text-right tabular-nums ${
                            (emp.vs_market_pct || 0) >= 0
                              ? 'text-light-on-success-container'
                              : 'text-light-on-surface-variant'
                          }`}
                        >
                          {emp.vs_market_pct !== null
                            ? `${emp.vs_market_pct >= 0 ? '+' : ''}${emp.vs_market_pct}%`
                            : 'N/A'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </article>
          </section>
        </>
      )}
    </div>
  )
}
