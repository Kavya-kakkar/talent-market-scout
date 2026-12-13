import { memo } from 'react'

const SkillsBarList = memo(function SkillsBarList({
  skills = [],
  showCount = true,
  numbered = false,
  maxItems = 7,
}) {
  const visible = skills.slice(0, maxItems)
  if (visible.length === 0) {
    return (
      <p className="font-body text-body-sm text-light-on-surface-variant py-4">
        No skill mentions extracted from the analyzed job postings yet.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {visible.map((item, idx) => {
        const widthPct = Math.max(4, Math.min(100, Number(item.share_pct) || 0))
        const barColor = idx < 2 ? 'bg-light-primary' : 'bg-light-secondary'
        return (
          <div key={item.skill} className="flex flex-col gap-1">
            <div className="flex justify-between gap-2 text-body-sm">
              <span className="font-label text-label-lg text-light-on-surface">
                {numbered ? `${item.rank || idx + 1}. ` : ''}
                {item.skill}
              </span>
              <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
                {showCount && item.posting_count !== undefined
                  ? `${item.posting_count} postings (${item.share_pct}%)`
                  : `${item.share_pct}%`}
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-light-surface-container overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                style={{ width: `${widthPct}%` }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
})

export default SkillsBarList
