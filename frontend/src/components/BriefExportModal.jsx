import { useState } from 'react'
import { Check, Copy, Download, X } from 'lucide-react'
import { downloadTextFile } from '../utils/format.js'

export default function BriefExportModal({ open, onClose, brief, markdown }) {
  const [activeTab, setActiveTab] = useState('markdown')
  const [copied, setCopied] = useState(false)

  if (!open || !brief) return null

  const jsonContent = JSON.stringify(brief, null, 2)
  const displayedContent = activeTab === 'markdown' ? markdown : jsonContent
  const slug = `${brief.job_role}_${brief.location}`.toLowerCase().replace(/[^a-z0-9]+/g, '_')

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(displayedContent)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  const handleDownload = () => {
    if (activeTab === 'markdown') {
      downloadTextFile(`${slug}_brief.md`, markdown, 'text/markdown;charset=utf-8')
    } else {
      downloadTextFile(`${slug}_brief.json`, jsonContent, 'application/json;charset=utf-8')
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Inspect and Export Market Brief"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-light-on-surface/40"
    >
      <div className="bg-light-surface border border-light-outline-variant rounded-md shadow-lg w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
        <header className="px-gutter-lg py-4 border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('markdown')}
              className={`px-3 py-1.5 rounded font-label text-label-lg transition-colors ${
                activeTab === 'markdown'
                  ? 'bg-light-primary-container text-light-primary'
                  : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
              }`}
            >
              Markdown Brief
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('json')}
              className={`px-3 py-1.5 rounded font-label text-label-lg transition-colors ${
                activeTab === 'json'
                  ? 'bg-light-primary-container text-light-primary'
                  : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
              }`}
            >
              Structured JSON
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-md hover:bg-light-surface-container"
            >
              {copied ? <Check className="w-4 h-4 text-light-success" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-95"
            >
              <Download className="w-4 h-4" />
              <span>Download {activeTab === 'markdown' ? '.md' : '.json'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="inline-flex items-center justify-center w-8 h-8 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>
        <div className="p-gutter-lg overflow-auto bg-light-surface-variant flex-1">
          <pre className="font-mono text-mono-sm text-light-on-surface whitespace-pre-wrap break-words leading-relaxed">
            {displayedContent}
          </pre>
        </div>
      </div>
    </div>
  )
}
