import { memo } from 'react'

const VARIANT_CLASSES = {
  success: 'bg-light-success-container text-light-on-success-container',
  warning: 'bg-light-warning-container text-light-on-warning-container',
  error: 'bg-light-error-container text-light-on-error-container',
  primary: 'bg-light-primary-container text-light-on-primary-container',
  neutral: 'bg-light-surface-container text-light-on-surface-variant',
}

const DOT_CLASSES = {
  success: 'bg-light-success',
  warning: 'bg-light-warning',
  error: 'bg-light-error',
  primary: 'bg-light-primary',
  neutral: 'bg-slate-muted',
}

const StatusBadge = memo(function StatusBadge({ label, variant = 'neutral', showDot = true, className = '' }) {
  const containerStyle = VARIANT_CLASSES[variant] || VARIANT_CLASSES.neutral
  const dotStyle = DOT_CLASSES[variant] || DOT_CLASSES.neutral
  return (
    <span
      role="status"
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label text-label-md ${containerStyle} ${className}`}
    >
      {showDot && <span className={`w-1.5 h-1.5 rounded-full ${dotStyle}`} />}
      <span>{label}</span>
    </span>
  )
})

export default StatusBadge
