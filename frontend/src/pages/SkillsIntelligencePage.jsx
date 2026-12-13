import { useCallback, useEffect, useState } from 'react'
import { BarChart3 } from 'lucide-react'
import EmptyState from '../components/EmptyState.jsx'
import ErrorAlert from '../components/ErrorAlert.jsx'
import { LoadingSkeleton } from '../components/LoadingSkeleton.jsx'
import SkillsBarList from '../components/SkillsBarList.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { api } from '../services/api.js'
import { getConfidenceVariant } from '../utils/format.js'

export default function SkillsIntelligencePage() {
  const [role, setRole] = useState('')
  const [location, setLocation] = useState('')
  const [seniority, setSeniority] = useState('')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadSkills = useCallback(async (signal) => {
    setLoading(true)
    setError('')
    try {
      const response = await api.getSkillsIntelligence({ role, location, seniority }, signal)
      setData(response)
    } catch (err) {
      if (err.name !== 'AbortError') {
        setError(err.message || 'Unable to load skills intelligence.')
      }
    } finally {
      setLoading(false)
    }
  }, [role, location, seniority])

  useEffect(() => {
    const controller = new AbortController()
    loadSkills(controller.signal)
    return () => controller.abort()
  }, [loadSkills])

  if (loading && !data) {
    return (
      <div className="max-w-[1120px] mx-auto">
        <LoadingSkeleton cards={3} />
      </div>
    )
  }

  const topSkills = data?.top_skills || []
  const locations = data?.locations || []
  const comparisonRows = data?.location_comparison || []
  const categoryShares = Object.entries(data?.category_shares || {})

  return (
    <div className="max-w-[1120px] mx-auto flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Skills Intelligence
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Cross-market skill frequency rankings, category mix, and regional comparisons.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            aria-label="Filter by job role"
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
            <option value="">All Locations</option>
            {(data?.available_locations || []).map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
          <select
            value={seniority}
            onChange={(e) => setSeniority(e.target.value)}
            aria-label="Filter by experience level"
            className="rounded border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
          >
            <option value="">All Experience Levels</option>
            {(data?.available_seniorities || []).map((sen) => (
              <option key={sen} value={sen}>
                {sen}
              </option>
            ))}
          </select>
        </div>
      </header>

      <ErrorAlert message={error} onRetry={() => loadSkills()} />

      {topSkills.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No skill intelligence available yet"
          description="Complete at least one AI market search to aggregate cross-market technical skills and regional comparisons."
          actionLabel="Start New Search"
          actionTo="/search"
        />
      ) : (
        <>
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
            <article className="lg:col-span-7 bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md h-full">
              <header className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-title text-title-lg text-light-on-surface">
                    Most In-Demand Skills Across Markets
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Aggregated across {data.total_postings_analyzed} analysed postings (spelling variants normalized).
                  </p>
                </div>
                <StatusBadge
                  label={`${data.overall_confidence} Confidence`}
                  variant={getConfidenceVariant(data.overall_confidence)}
                  showDot={false}
                />
              </header>
              <SkillsBarList skills={topSkills} showCount numbered maxItems={8} />
            </article>

            <article className="lg:col-span-5 bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md h-full">
              <header>
                <h2 className="font-title text-title-lg text-light-on-surface">
                  Skill Category Distribution
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Share of extracted demand by technical domain
                </p>
              </header>
              <ul className="flex flex-col divide-y divide-light-outline-variant">
                {categoryShares.map(([cat, share]) => (
                  <li key={cat} className="py-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-title text-title-md text-light-on-surface">{cat}</p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Normalized skill mentions across sample
                      </p>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-md tabular-nums">
                      {share}%
                    </span>
                  </li>
                ))}
              </ul>
            </article>
          </section>

          <section className="bg-light-surface border border-light-outline-variant rounded-md overflow-hidden shadow-sm">
            <header className="px-gutter-lg py-4 border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-title text-title-lg text-light-on-surface">
                  Skill Demand Comparison by Location
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Percentage of relevant postings requiring each skill across researched hubs.
                </p>
              </div>
              <span className="font-label text-label-md text-light-on-surface-variant">
                {locations.length} active hub{locations.length === 1 ? '' : 's'}
              </span>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                      Skill
                    </th>
                    <th scope="col" className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant">
                      Category
                    </th>
                    {locations.map((loc) => (
                      <th
                        key={loc}
                        scope="col"
                        className="px-gutter-lg py-3 font-label text-label-md text-light-on-surface-variant text-right"
                      >
                        {loc}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant text-body-md">
                  {comparisonRows.map((row) => (
                    <tr key={row.skill} className="hover:bg-light-surface-container-low transition-colors">
                      <td className="px-gutter-lg py-3 font-title text-title-md text-light-on-surface">
                        {row.skill}
                      </td>
                      <td className="px-gutter-lg py-3 text-light-on-surface-variant">
                        {row.category}
                      </td>
                      {locations.map((loc) => (
                        <td key={loc} className="px-gutter-lg py-3 text-right tabular-nums">
                          {row.location_shares?.[loc] ?? 0}%
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
