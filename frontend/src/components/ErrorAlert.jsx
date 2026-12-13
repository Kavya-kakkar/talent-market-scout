import { AlertCircle } from 'lucide-react'

export default function ErrorAlert({ title = 'Unable to load data', message, onRetry }) {
  if (!message) return null
  return (
    <div
      role="alert"
      className="bg-light-error-container border border-light-outline-variant rounded-md p-gutter-md flex flex-wrap items-start justify-between gap-3"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-light-error shrink-0 mt-0.5" strokeWidth={1.75} />
        <div className="flex flex-col gap-0.5">
          <h3 className="font-title text-title-md text-light-on-error-container">{title}</h3>
          <p className="font-body text-body-sm text-light-on-error-container">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-3 py-1.5 rounded bg-light-surface border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container transition-colors"
        >
          Retry
        </button>
      )}
    </div>
  )
}
