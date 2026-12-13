import { useEffect } from 'react'
import { LogOut, X } from 'lucide-react'

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirming = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!open) return undefined
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !confirming) {
        onCancel()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open, confirming, onCancel])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-light-on-surface/40"
      onClick={(event) => {
        if (event.target === event.currentTarget && !confirming) {
          onCancel()
        }
      }}
    >
      <div className="bg-light-surface border border-light-outline-variant rounded-md shadow-xl w-full max-w-md p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-light-error-container text-light-error flex items-center justify-center shrink-0">
              <LogOut className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <h2 id="confirm-dialog-title" className="font-title text-title-lg text-light-on-surface">
                {title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={confirming}
            aria-label="Close dialog"
            className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="font-body text-body-md text-light-on-surface-variant">{description}</p>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-light-outline-variant">
          <button
            type="button"
            onClick={onCancel}
            disabled={confirming}
            className="px-gutter-md py-2 rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-lg hover:bg-light-surface-container transition-colors duration-state-change"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={confirming}
            className="px-gutter-md py-2 rounded bg-light-error text-light-on-error font-label text-label-lg hover:opacity-95 disabled:opacity-60 transition-opacity duration-state-change"
          >
            {confirming ? 'Signing Out...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
