import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'

export default function EmptyState({
  title,
  description,
  actionLabel,
  actionTo,
  secondaryActionLabel,
  onSecondaryAction,
  icon: Icon = Search,
}) {
  return (
    <section className="bg-light-surface border border-light-outline-variant rounded-md p-gutter-xl text-center flex flex-col items-center justify-center gap-gutter-md shadow-sm">
      <div className="w-12 h-12 rounded-full bg-light-primary-container text-light-primary flex items-center justify-center">
        <Icon className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
      </div>
      <div className="max-w-md flex flex-col gap-1">
        <h3 className="font-title text-title-lg text-light-on-surface">{title}</h3>
        <p className="font-body text-body-md text-light-on-surface-variant">{description}</p>
      </div>
      {(actionTo || onSecondaryAction) && (
        <div className="flex flex-wrap items-center justify-center gap-3">
          {secondaryActionLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="px-gutter-md py-2 rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-lg hover:bg-light-surface-container transition-colors duration-state-change"
            >
              {secondaryActionLabel}
            </button>
          )}
          {actionTo && actionLabel && (
            <Link
              to={actionTo}
              className="inline-flex items-center gap-2 px-gutter-md py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-95 transition-opacity"
            >
              {actionLabel}
            </Link>
          )}
        </div>
      )}
    </section>
  )
}
