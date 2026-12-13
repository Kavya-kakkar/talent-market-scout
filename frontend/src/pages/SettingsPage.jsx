import { useEffect, useState } from 'react'
import { Check, RefreshCw } from 'lucide-react'
import ErrorAlert from '../components/ErrorAlert.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { api } from '../services/api.js'

export default function SettingsPage() {
  const [health, setHealth] = useState(null)
  const [healthError, setHealthError] = useState('')
  const [checking, setChecking] = useState(true)

  const [currency, setCurrency] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('tms_defaults') || '{}').currency || 'INR'
    } catch {
      return 'INR'
    }
  })
  const [seniority, setSeniority] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('tms_defaults') || '{}').seniority || 'Mid-Level'
    } catch {
      return 'Mid-Level'
    }
  })
  const [workArrangement, setWorkArrangement] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('tms_defaults') || '{}').workArrangement || 'Any'
    } catch {
      return 'Any'
    }
  })
  const [targetPostings, setTargetPostings] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('tms_defaults') || '{}').targetPostings || 100
    } catch {
      return 100
    }
  })
  const [savedToast, setSavedToast] = useState(false)

  const checkBackend = async () => {
    setChecking(true)
    setHealthError('')
    try {
      const res = await api.getHealth()
      setHealth(res)
    } catch (err) {
      setHealthError(err.message || 'Backend API unreachable.')
    } finally {
      setChecking(false)
    }
  }

  useEffect(() => {
    checkBackend()
  }, [])

  const handleSave = (event) => {
    event.preventDefault()
    localStorage.setItem(
      'tms_defaults',
      JSON.stringify({
        currency,
        seniority,
        workArrangement,
        targetPostings: Number(targetPostings),
      })
    )
    setSavedToast(true)
    setTimeout(() => setSavedToast(false), 2000)
  }

  return (
    <div className="max-w-[920px] mx-auto flex flex-col gap-gutter-lg">
      <header className="flex flex-col gap-1">
        <h1 className="font-headline text-headline-lg text-light-on-surface">Settings</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Configure search defaults and verify backend AI &amp; Jobs API connectivity.
        </p>
      </header>

      <ErrorAlert title="Backend connectivity check failed" message={healthError} onRetry={checkBackend} />

      <section className="bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-title text-title-lg text-light-on-surface">Backend System Status</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Live status reported by FastAPI without exposing server secrets.
            </p>
          </div>
          <button
            type="button"
            onClick={checkBackend}
            disabled={checking}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-md hover:bg-light-surface-container"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
          <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between gap-2">
            <span className="font-label text-label-lg text-light-on-surface">API Server</span>
            <StatusBadge
              label={health?.status === 'ok' ? 'Connected' : 'Offline'}
              variant={health?.status === 'ok' ? 'success' : 'error'}
            />
          </div>
          <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between gap-2">
            <span className="font-label text-label-lg text-light-on-surface">OpenAI LLM</span>
            <StatusBadge
              label={health?.openai_configured ? health.openai_model : 'Not Configured'}
              variant={health?.openai_configured ? 'success' : 'warning'}
            />
          </div>
          <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between gap-2">
            <span className="font-label text-label-lg text-light-on-surface">Adzuna Jobs API</span>
            <StatusBadge
              label={health?.adzuna_configured ? 'Configured' : 'Missing Credentials'}
              variant={health?.adzuna_configured ? 'success' : 'warning'}
            />
          </div>
        </div>
      </section>

      <form
        onSubmit={handleSave}
        className="bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md"
      >
        <h2 className="font-title text-title-lg text-light-on-surface">Default Intake Preferences</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg text-light-on-surface">Default Currency</span>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="GBP">GBP (£)</option>
              <option value="EUR">EUR (€)</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg text-light-on-surface">Default Seniority</span>
            <select
              value={seniority}
              onChange={(e) => setSeniority(e.target.value)}
              className="w-full rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            >
              <option value="Entry Level">Entry Level</option>
              <option value="Junior">Junior</option>
              <option value="Mid-Level">Mid-Level</option>
              <option value="Senior">Senior</option>
              <option value="Lead / Principal">Lead / Principal</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg text-light-on-surface">Default Work Arrangement</span>
            <select
              value={workArrangement}
              onChange={(e) => setWorkArrangement(e.target.value)}
              className="w-full rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            >
              <option value="Any">Any</option>
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
              <option value="On-site">On-site</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg text-light-on-surface">Default Target Postings</span>
            <input
              type="number"
              min={10}
              max={500}
              value={targetPostings}
              onChange={(e) => setTargetPostings(e.target.value)}
              className="w-full rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:outline-none"
            />
          </label>
        </div>
        <div className="flex items-center justify-end gap-3 pt-2 border-t border-light-outline-variant">
          {savedToast && (
            <span className="inline-flex items-center gap-1 text-body-sm text-light-on-success-container font-label">
              <Check className="w-4 h-4" /> Preferences saved
            </span>
          )}
          <button
            type="submit"
            className="px-gutter-lg py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-95"
          >
            Save Preferences
          </button>
        </div>
      </form>
    </div>
  )
}
