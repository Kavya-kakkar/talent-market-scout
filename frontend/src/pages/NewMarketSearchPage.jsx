import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check, Info, Loader2, MapPin, Play } from 'lucide-react'
import ErrorAlert from '../components/ErrorAlert.jsx'
import { useProfile } from '../context/ProfileContext.jsx'
import { api } from '../services/api.js'

const SENIORITY_OPTIONS = [
  'Entry Level',
  'Junior',
  'Mid-Level',
  'Senior',
  'Lead / Principal',
]

const ARRANGEMENT_OPTIONS = ['Any', 'Remote', 'Hybrid', 'On-site']
const EMPLOYMENT_OPTIONS = ['Full-time', 'Contract', 'Part-time', 'Any']
const CURRENCY_OPTIONS = [
  { code: 'INR', label: 'INR (₹)' },
  { code: 'USD', label: 'USD ($)' },
  { code: 'GBP', label: 'GBP (£)' },
  { code: 'EUR', label: 'EUR (€)' },
  { code: 'AUD', label: 'AUD (A$)' },
  { code: 'CAD', label: 'CAD (C$)' },
  { code: 'SGD', label: 'SGD (S$)' },
]

function loadSavedDefaults() {
  try {
    const raw = localStorage.getItem('tms_defaults')
    if (!raw) return {}
    return JSON.parse(raw)
  } catch {
    return {}
  }
}

export default function NewMarketSearchPage() {
  const navigate = useNavigate()
  const { profile } = useProfile()
  const saved = loadSavedDefaults()

  const [jobRole, setJobRole] = useState('')
  const [location, setLocation] = useState(profile?.default_location || saved.defaultLocation || '')
  const [seniority, setSeniority] = useState(saved.seniority || 'Mid-Level')
  const [workArrangement, setWorkArrangement] = useState(saved.workArrangement || 'Any')
  const [employmentType, setEmploymentType] = useState('Full-time')
  const [currency, setCurrency] = useState(profile?.preferred_currency || saved.currency || 'INR')
  const [targetPostings, setTargetPostings] = useState(saved.targetPostings || 100)
  const [additionalRequirements, setAdditionalRequirements] = useState('')

  const [fieldErrors, setFieldErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const validate = () => {
    const errors = {}
    if (!jobRole.trim() || jobRole.trim().length < 2) {
      errors.jobRole = 'Please enter a job title or role (at least 2 characters).'
    }
    if (!location.trim() || location.trim().length < 2) {
      errors.location = 'Please enter a hiring city, region, or country.'
    }
    const countNum = Number(targetPostings)
    if (Number.isNaN(countNum) || countNum < 10 || countNum > 500) {
      errors.targetPostings = 'Target postings must be between 10 and 500.'
    }
    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitError('')
    if (!validate()) return

    setSubmitting(true)
    try {
      const result = await api.startResearch({
        job_role: jobRole.trim(),
        location: location.trim(),
        seniority,
        work_arrangement: workArrangement,
        employment_type: employmentType,
        currency,
        target_postings: Number(targetPostings),
        additional_requirements: additionalRequirements.trim(),
      })

      if (result.status === 'awaiting_clarification') {
        navigate(`/clarification/${result.thread_id}`, { state: { run: result.run } })
      } else {
        navigate(`/workflow/${result.thread_id}`)
      }
    } catch (err) {
      setSubmitError(err.message || 'Unable to start AI market research.')
      setSubmitting(false)
    }
  }

  return (
    <div className="max-w-[1040px] mx-auto flex flex-col gap-gutter-xl">
      <header className="flex flex-col gap-1">
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          Start a new market search
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Tell us who you&apos;re hiring. Our AI agent will research the market for you.
        </p>
      </header>

      <ErrorAlert title="Submission error" message={submitError} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-8 bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg sm:p-gutter-xl shadow-sm flex flex-col gap-gutter-lg"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-light-on-surface">
                Job Title <span className="text-light-error">*</span>
              </span>
              <input
                type="text"
                name="job_role"
                value={jobRole}
                onChange={(e) => {
                  setJobRole(e.target.value)
                  if (fieldErrors.jobRole) setFieldErrors((p) => ({ ...p, jobRole: '' }))
                }}
                placeholder="e.g. Data Analyst, Python Developer, AI Engineer"
                className={`w-full rounded border bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-slate-muted focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none transition-colors duration-state-change ${
                  fieldErrors.jobRole ? 'border-light-error' : 'border-light-outline-variant'
                }`}
              />
              {fieldErrors.jobRole && (
                <span className="font-body text-body-sm text-light-error">{fieldErrors.jobRole}</span>
              )}
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-light-on-surface">
                Hiring Location <span className="text-light-error">*</span>
              </span>
              <div className="relative flex items-center">
                <span aria-hidden="true" className="absolute left-3.5 text-slate-muted pointer-events-none">
                  <MapPin className="w-4 h-4" strokeWidth={1.75} />
                </span>
                <input
                  type="text"
                  name="location"
                  value={location}
                  onChange={(e) => {
                    setLocation(e.target.value)
                    if (fieldErrors.location) setFieldErrors((p) => ({ ...p, location: '' }))
                  }}
                  placeholder="e.g. Bangalore, India or Austin, TX"
                  className={`w-full rounded border bg-light-surface pl-10 pr-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-slate-muted focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none transition-colors duration-state-change ${
                    fieldErrors.location ? 'border-light-error' : 'border-light-outline-variant'
                  }`}
                />
              </div>
              {fieldErrors.location && (
                <span className="font-body text-body-sm text-light-error">{fieldErrors.location}</span>
              )}
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-light-on-surface">Seniority Level</span>
              <select
                value={seniority}
                onChange={(e) => setSeniority(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              >
                {SENIORITY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-light-on-surface">Work Arrangement</span>
              <select
                value={workArrangement}
                onChange={(e) => setWorkArrangement(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              >
                {ARRANGEMENT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-light-on-surface">Employment Type</span>
              <select
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              >
                {EMPLOYMENT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-light-on-surface">Currency</span>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              >
                {CURRENCY_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md items-end">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-light-on-surface">
                Target Number of Job Postings
              </span>
              <input
                type="number"
                value={targetPostings}
                min={10}
                max={500}
                onChange={(e) => setTargetPostings(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
              {fieldErrors.targetPostings ? (
                <span className="font-body text-body-sm text-light-error">
                  {fieldErrors.targetPostings}
                </span>
              ) : (
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  Default sample size is 100 verified postings (supports 10–500).
                </span>
              )}
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg text-light-on-surface">
              Additional Hiring Requirements
            </span>
            <textarea
              rows={4}
              value={additionalRequirements}
              onChange={(e) => setAdditionalRequirements(e.target.value)}
              placeholder="Add preferred skills, industry, qualifications or other hiring requirements..."
              className="w-full rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-slate-muted focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none resize-y"
            />
          </label>

          <div className="pt-gutter-md border-t border-light-outline-variant flex flex-wrap items-center justify-end gap-3">
            <Link
              to="/"
              className="inline-flex items-center justify-center px-gutter-md py-2.5 rounded bg-light-surface text-light-on-surface border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container transition-colors duration-state-change"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 px-gutter-lg py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-95 disabled:opacity-60 transition-opacity duration-state-change shadow-sm"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>{submitting ? 'Starting AI Research...' : 'Start AI Market Research'}</span>
            </button>
          </div>
        </form>

        <aside className="lg:col-span-4 bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded bg-light-primary-container text-light-primary flex items-center justify-center shrink-0">
              <Info className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <h2 className="font-title text-title-lg text-light-on-surface">
              What our AI agent delivers
            </h2>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Powered by a guided LangGraph workflow, each search pauses for clarification if your brief is broad, then compiles an evidence-backed report.
          </p>
          <ul className="flex flex-col gap-3.5 pt-2 border-t border-light-outline-variant">
            <li className="flex items-start gap-2.5">
              <Check className="w-4 h-4 text-light-primary mt-0.5 shrink-0" strokeWidth={2} />
              <div>
                <p className="font-title text-title-md text-light-on-surface">
                  Real job posting research
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Retrieves and deduplicates live listings from verified job APIs.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <Check className="w-4 h-4 text-light-primary mt-0.5 shrink-0" strokeWidth={2} />
              <div>
                <p className="font-title text-title-md text-light-on-surface">
                  Salary benchmarking
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Computes P25, median, and P75 bands with disclosure rates.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <Check className="w-4 h-4 text-light-primary mt-0.5 shrink-0" strokeWidth={2} />
              <div>
                <p className="font-title text-title-md text-light-on-surface">
                  Skills demand analysis
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Ranks core technical skills and normalizes spelling variants.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <Check className="w-4 h-4 text-light-primary mt-0.5 shrink-0" strokeWidth={2} />
              <div>
                <p className="font-title text-title-md text-light-on-surface">
                  AI-generated hiring recommendations
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Provides outlook scoring and JD priorities backed by citations.
                </p>
              </div>
            </li>
          </ul>
        </aside>
      </div>
    </div>
  )
}
