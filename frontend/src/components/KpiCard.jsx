import { memo } from 'react'

const KpiCard = memo(function KpiCard({
  title,
  value,
  subtext,
  badgeText,
  icon: Icon,
  iconClassName = 'bg-light-primary-container text-light-primary',
  valueClassName = 'text-light-on-surface',
}) {
  return (
    <article className="bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm h-full">
      <header className="flex items-center justify-between gap-2">
        <h2 className="font-label text-label-lg text-light-on-surface-variant">{title}</h2>
        {Icon && (
          <span className={`w-8 h-8 rounded flex items-center justify-center shrink-0 ${iconClassName}`}>
            <Icon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </span>
        )}
      </header>
      <div className="flex flex-wrap items-center gap-gutter-sm">
        <span className={`font-display text-display-md tabular-nums ${valueClassName}`}>
          {value}
        </span>
        {badgeText && (
          <span className="font-label text-label-md text-light-on-success-container bg-light-success-container px-2 py-0.5 rounded-full tabular-nums">
            {badgeText}
          </span>
        )}
        {subtext && (
          <span className="font-body text-body-sm text-light-on-surface-variant">
            {subtext}
          </span>
        )}
      </div>
    </article>
  )
})

export default KpiCard
