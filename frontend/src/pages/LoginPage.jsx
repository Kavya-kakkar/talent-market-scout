import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Building2, KeyRound, Loader2, Lock, Mail, MapPin, User } from 'lucide-react'
import ErrorAlert from '../components/ErrorAlert.jsx'
import { useProfile } from '../context/ProfileContext.jsx'

const CURRENCY_OPTIONS = [
  { code: 'INR', label: 'INR (₹)' },
  { code: 'USD', label: 'USD ($)' },
  { code: 'GBP', label: 'GBP (£)' },
  { code: 'EUR', label: 'EUR (€)' },
  { code: 'AUD', label: 'AUD (A$)' },
  { code: 'CAD', label: 'CAD (C$)' },
  { code: 'SGD', label: 'SGD (S$)' },
]

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { signIn, register } = useProfile()

  const [mode, setMode] = useState('signin')
  const [email, setEmail] = useState(() => localStorage.getItem('tms_last_email') || '')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [jobTitle, setJobTitle] = useState('Talent Acquisition Lead')
  const [organization, setOrganization] = useState('')
  const [preferredCurrency, setPreferredCurrency] = useState('INR')
  const [defaultLocation, setDefaultLocation] = useState('Bengaluru, India')

  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const redirectTo = location.state?.from?.pathname || '/'

  const switchMode = (nextMode) => {
    setMode(nextMode)
    setError('')
    setPassword('')
    setConfirmPassword('')
  }

  const handleUseDemoAccount = () => {
    setMode('signin')
    setEmail('kavya@talentmarketscout.ai')
    setPassword('Scout@2026')
    setError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')

    if (mode === 'signin') {
      if (!email.trim() || !password) {
        setError('Please enter your email address and password.')
        return
      }
      setSubmitting(true)
      try {
        await signIn(email.trim(), password)
        navigate(redirectTo, { replace: true })
      } catch (err) {
        setError(err.message || 'Sign in failed.')
        setSubmitting(false)
      }
      return
    }

    if (!fullName.trim()) {
      setError('Full name is required to create an account.')
      return
    }
    if (!email.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setError('Please enter a valid email address.')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      await register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        job_title: jobTitle.trim() || 'AI Research Analyst',
        organization: organization.trim(),
        preferred_currency: preferredCurrency,
        default_location: defaultLocation.trim(),
      })
      navigate(redirectTo, { replace: true })
    } catch (err) {
      setError(err.message || 'Account creation failed.')
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-light-surface-variant flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-light-surface border border-light-outline-variant rounded-md shadow-sm p-gutter-xl flex flex-col gap-gutter-lg">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded bg-light-primary flex items-center justify-center shrink-0">
            <svg
              className="w-5 h-5 text-light-on-primary"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <circle cx="12" cy="12" r="4.5" />
              <circle cx="12" cy="12" r="1" fill="currentColor" />
              <path d="M12 3v2.5M21 12h-2.5" />
            </svg>
          </div>
          <div className="flex flex-col">
            <span className="font-title text-title-lg text-light-on-surface leading-tight">
              Talent Market Scout
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
              AI TALENT INTELLIGENCE
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded bg-light-surface-container border border-light-outline-variant">
          <button
            type="button"
            onClick={() => switchMode('signin')}
            className={`py-2 rounded-sm font-label text-label-lg transition-colors duration-state-change ${
              mode === 'signin'
                ? 'bg-light-surface text-light-primary shadow-sm'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`py-2 rounded-sm font-label text-label-lg transition-colors duration-state-change ${
              mode === 'register'
                ? 'bg-light-surface text-light-primary shadow-sm'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Create Account
          </button>
        </div>

        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            {mode === 'signin' ? 'Sign in to workspace' : 'Create your account'}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {mode === 'signin'
              ? 'Authenticate to access market intelligence reports and LangGraph research workflows.'
              : 'Register an analyst account to run market searches and save hiring preferences.'}
          </p>
        </div>

        <ErrorAlert title="Authentication failed" message={error} />

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-gutter-md">
          {mode === 'register' && (
            <>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface">Full Name</span>
                <div className="relative flex items-center">
                  <User
                    className="w-4 h-4 text-slate-muted absolute left-3.5 pointer-events-none"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    name="full_name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Kavya Sharma"
                    className="w-full rounded border border-light-outline-variant bg-light-surface pl-10 pr-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-slate-muted focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </div>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-light-on-surface">Job Title</span>
                  <input
                    type="text"
                    name="job_title"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="AI Research Analyst"
                    className="w-full rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-slate-muted focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-light-on-surface">Organization</span>
                  <div className="relative flex items-center">
                    <Building2
                      className="w-4 h-4 text-slate-muted absolute left-3.5 pointer-events-none"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      name="organization"
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder="Optional"
                      className="w-full rounded border border-light-outline-variant bg-light-surface pl-10 pr-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-slate-muted focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                    />
                  </div>
                </label>
              </div>
            </>
          )}

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg text-light-on-surface">Email Address</span>
            <div className="relative flex items-center">
              <Mail
                className="w-4 h-4 text-slate-muted absolute left-3.5 pointer-events-none"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                type="email"
                name="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="kavya@talentmarketscout.ai"
                className="w-full rounded border border-light-outline-variant bg-light-surface pl-10 pr-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-slate-muted focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </div>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg text-light-on-surface">Password</span>
            <div className="relative flex items-center">
              <Lock
                className="w-4 h-4 text-slate-muted absolute left-3.5 pointer-events-none"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                type="password"
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
                className="w-full rounded border border-light-outline-variant bg-light-surface pl-10 pr-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-slate-muted focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </div>
          </label>

          {mode === 'register' && (
            <>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface">
                  Confirm Password
                </span>
                <div className="relative flex items-center">
                  <KeyRound
                    className="w-4 h-4 text-slate-muted absolute left-3.5 pointer-events-none"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <input
                    type="password"
                    name="confirm_password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full rounded border border-light-outline-variant bg-light-surface pl-10 pr-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-slate-muted focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </div>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-light-on-surface">Currency</span>
                  <select
                    name="preferred_currency"
                    value={preferredCurrency}
                    onChange={(e) => setPreferredCurrency(e.target.value)}
                    className="w-full rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  >
                    {CURRENCY_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Default Location
                  </span>
                  <div className="relative flex items-center">
                    <MapPin
                      className="w-4 h-4 text-slate-muted absolute left-3.5 pointer-events-none"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      name="default_location"
                      value={defaultLocation}
                      onChange={(e) => setDefaultLocation(e.target.value)}
                      placeholder="Bengaluru, India"
                      className="w-full rounded border border-light-outline-variant bg-light-surface pl-10 pr-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-slate-muted focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                    />
                  </div>
                </label>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 w-full inline-flex items-center justify-center gap-2 px-gutter-lg py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-95 disabled:opacity-60 transition-opacity shadow-sm"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>
              {submitting
                ? mode === 'signin'
                  ? 'Signing in...'
                  : 'Creating account...'
                : mode === 'signin'
                  ? 'Sign In'
                  : 'Create Account'}
            </span>
          </button>
        </form>

        {mode === 'signin' && (
          <div className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5 text-body-sm">
              <span className="font-title text-light-on-surface">Demo Workspace Account</span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant">
                kavya@talentmarketscout.ai · Scout@2026
              </span>
            </div>
            <button
              type="button"
              onClick={handleUseDemoAccount}
              className="px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface text-light-primary font-label text-label-md hover:bg-light-primary-container transition-colors shrink-0"
            >
              Fill
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
