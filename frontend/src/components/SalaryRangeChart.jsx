import { memo } from 'react'
import { formatCurrency, formatShortCurrency } from '../utils/format.js'

const SalaryRangeChart = memo(function SalaryRangeChart({ salaryStats }) {
  if (!salaryStats || salaryStats.disclosed_count === 0 || salaryStats.median_salary === null) {
    return (
      <div className="p-4 rounded bg-light-warning-container border border-light-outline-variant text-body-sm text-light-on-warning-container">
        No postings in this sample disclosed explicit annual compensation. Percentiles cannot be calculated without fabricated estimates.
      </div>
    )
  }

  const currency = salaryStats.currency
  const minVal = salaryStats.min_salary ?? salaryStats.p25_salary ?? salaryStats.median_salary
  const maxVal = salaryStats.max_salary ?? salaryStats.p75_salary ?? salaryStats.median_salary
  const p25Val = salaryStats.p25_salary ?? minVal
  const medVal = salaryStats.median_salary
  const p75Val = salaryStats.p75_salary ?? maxVal

  const span = Math.max(1, maxVal - minVal)
  const p25Left = Math.max(2, Math.min(92, ((p25Val - minVal) / span) * 90 + 4))
  const p75Left = Math.max(p25Left + 4, Math.min(96, ((p75Val - minVal) / span) * 90 + 4))
  const medLeft = Math.max(4, Math.min(94, ((medVal - minVal) / span) * 90 + 4))
  const bandWidth = Math.max(4, p75Left - p25Left)

  return (
    <div className="flex flex-col justify-between gap-gutter-lg h-full">
      <div className="flex flex-col gap-3 py-2">
        <div className="flex justify-between gap-2 text-label-md font-label text-light-on-surface-variant tabular-nums">
          <span>Min: {formatShortCurrency(minVal, currency)}</span>
          <span>P25: {formatShortCurrency(p25Val, currency)}</span>
          <span className="text-light-primary font-title">
            Median: {formatShortCurrency(medVal, currency)}
          </span>
          <span>P75: {formatShortCurrency(p75Val, currency)}</span>
          <span>Max: {formatShortCurrency(maxVal, currency)}</span>
        </div>
        <div className="relative w-full h-5 rounded-full bg-light-surface-container flex items-center px-1">
          <div className="absolute left-[4%] right-[4%] h-1 bg-light-outline rounded-full" />
          <div
            className="absolute h-3.5 rounded-full bg-light-secondary opacity-85"
            style={{ left: `${p25Left}%`, width: `${bandWidth}%` }}
          />
          <div
            className="absolute w-3.5 h-5 rounded-sm bg-light-primary border-2 border-light-surface shadow-sm -translate-x-1/2"
            style={{ left: `${medLeft}%` }}
          />
        </div>
        <div className="flex flex-wrap items-center gap-gutter-lg pt-1 text-body-sm font-body text-light-on-surface-variant">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2 rounded-sm bg-light-secondary inline-block" />
            Middle 50% (P25–P75)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-light-primary inline-block" />
            Observed Median
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-3 border-t border-light-outline-variant text-center">
        <div>
          <p className="font-label text-label-md text-light-on-surface-variant">Min</p>
          <p className="font-title text-title-md text-light-on-surface tabular-nums">
            {formatCurrency(minVal, currency)}
          </p>
        </div>
        <div>
          <p className="font-label text-label-md text-light-on-surface-variant">P25</p>
          <p className="font-title text-title-md text-light-on-surface tabular-nums">
            {formatCurrency(p25Val, currency)}
          </p>
        </div>
        <div>
          <p className="font-label text-label-md text-light-primary">Median</p>
          <p className="font-title text-title-md text-light-primary tabular-nums">
            {formatCurrency(medVal, currency)}
          </p>
        </div>
        <div>
          <p className="font-label text-label-md text-light-on-surface-variant">P75</p>
          <p className="font-title text-title-md text-light-on-surface tabular-nums">
            {formatCurrency(p75Val, currency)}
          </p>
        </div>
        <div>
          <p className="font-label text-label-md text-light-on-surface-variant">Max</p>
          <p className="font-title text-title-md text-light-on-surface tabular-nums">
            {formatCurrency(maxVal, currency)}
          </p>
        </div>
      </div>
    </div>
  )
})

export default SalaryRangeChart
