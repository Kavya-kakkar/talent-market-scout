import { useEffect, useState } from 'react'
import { Building2, Calendar, Check, Clock, Edit3, KeyRound, Loader2, Mail, MapPin, Save, ShieldCheck, User, X } from 'lucide-react'
import ErrorAlert from '../components/ErrorAlert.jsx'
import { LoadingSkeleton } from '../components/LoadingSkeleton.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import { useProfile } from '../context/ProfileContext.jsx'
import { formatFormattedDate, getInitials } from '../utils/format.js'

const CURRENCY_OPTIONS = [
  { code: 'INR', label: 'INR (₹)' },
  { code: 'USD', label: 'USD ($)' },
  { code: 'GBP', label: 'GBP (£)' },
  { code: 'EUR', label: 'EUR (€)' },
  { code: 'AUD', label: 'AUD (A$)' },
  { code: 'CAD', label: 'CAD (C$)' },
  { code: 'SGD', label: 'SGD (S$)' },
]

function formatDateTime(isoString) {
  if (!isoString) return 'Not available'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return isoString
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export default function ProfilePage() {
  const { profile, loading, error, refreshProfile, saveProfile, changePassword } = useProfile()
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saveSuccess, setSaveSuccess] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  })
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [passwordSuccess, setPasswordSuccess] = useState('')

  const [formState, setFormState] = useState({
    full_name: '',
    email: '',
    job_title: '',
    organization: '',
    preferred_currency: 'INR',
    default_location: '',
    notification_preferences: {
      research_completed: true,
      clarification_needed: true,
      weekly_digest: false,
    },
  })

  useEffect(() => {
    if (!profile) return
    setFormState({
      full_name: profile.full_name || '',
      email: profile.email || '',
      job_title: profile.job_title || '',
      organization: profile.organization || '',
      preferred_currency: profile.preferred_currency || 'INR',
      default_location: profile.default_location || '',
      notification_preferences: {
        research_completed: profile.notification_preferences?.research_completed ?? true,
        clarification_needed: profile.notification_preferences?.clarification_needed ?? true,
        weekly_digest: profile.notification_preferences?.weekly_digest ?? false,
      },
    })
  }, [profile])

  if (loading && !profile) {
    return (
      <div className="max-w-[1040px] mx-auto">
        <LoadingSkeleton cards={3} />
      </div>
    )
  }

  const validate = () => {
    const errors = {}
    if (!formState.full_name.trim()) {
      errors.full_name = 'Full name is required.'
    }
    if (!formState.email.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(formState.email.trim())) {
      errors.email = 'Please enter a valid email address.'
    }
    if (!formState.job_title.trim()) {
      errors.job_title = 'Job title is required.'
    }
    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleCancel = () => {
    setEditing(false)
    setFieldErrors({})
    setSaveError('')
    if (profile) {
      setFormState({
        full_name: profile.full_name || '',
        email: profile.email || '',
        job_title: profile.job_title || '',
        organization: profile.organization || '',
        preferred_currency: profile.preferred_currency || 'INR',
        default_location: profile.default_location || '',
        notification_preferences: {
          research_completed: profile.notification_preferences?.research_completed ?? true,
          clarification_needed: profile.notification_preferences?.clarification_needed ?? true,
          weekly_digest: profile.notification_preferences?.weekly_digest ?? false,
        },
      })
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSaveError('')
    setSaveSuccess('')
    if (!validate()) return

    setSaving(true)
    try {
      await saveProfile({
        full_name: formState.full_name.trim(),
        email: formState.email.trim(),
        job_title: formState.job_title.trim(),
        organization: formState.organization.trim(),
        preferred_currency: formState.preferred_currency,
        default_location: formState.default_location.trim(),
        notification_preferences: formState.notification_preferences,
      })
      setEditing(false)
      setSaveSuccess('Profile updated and persisted successfully.')
      setTimeout(() => setSaveSuccess(''), 3000)
    } catch (err) {
      setSaveError(err.message || 'Failed to update profile.')
    } finally {
      setSaving(false)
    }
  }

  const handlePasswordSubmit = async (event) => {
    event.preventDefault()
    setPasswordError('')
    setPasswordSuccess('')

    if (!passwordForm.current_password) {
      setPasswordError('Please enter your current password.')
      return
    }
    if (passwordForm.new_password.length < 8) {
      setPasswordError('New password must be at least 8 characters.')
      return
    }
    if (passwordForm.new_password !== passwordForm.confirm_password) {
      setPasswordError('New password and confirmation do not match.')
      return
    }

    setPasswordSaving(true)
    try {
      await changePassword(passwordForm.current_password, passwordForm.new_password)
      setPasswordForm({ current_password: '', new_password: '', confirm_password: '' })
      setPasswordSuccess('Password updated successfully.')
      setTimeout(() => setPasswordSuccess(''), 3000)
    } catch (err) {
      setPasswordError(err.message || 'Failed to update password.')
    } finally {
      setPasswordSaving(false)
    }
  }

  const displayName = profile?.full_name || 'Kavya'
  const initials = getInitials(displayName)

  return (
    <div className="max-w-[1040px] mx-auto flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-light-on-surface">My Profile</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Manage your personal details, default hiring preferences, and workspace account information.
          </p>
        </div>
        {!editing ? (
          <button
            type="button"
            onClick={() => {
              setSaveSuccess('')
              setSaveError('')
              setEditing(true)
            }}
            className="inline-flex items-center gap-2 px-gutter-md py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-95 transition-opacity shadow-sm"
          >
            <Edit3 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Edit Profile</span>
          </button>
        ) : (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleCancel}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-gutter-md py-2.5 rounded border border-light-outline-variant bg-light-surface text-light-on-surface font-label text-label-lg hover:bg-light-surface-container transition-colors"
            >
              <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Cancel</span>
            </button>
            <button
              type="submit"
              form="profile-edit-form"
              disabled={saving}
              className="inline-flex items-center gap-2 px-gutter-md py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-95 disabled:opacity-60 transition-opacity shadow-sm"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        )}
      </header>

      <ErrorAlert title="Unable to load profile" message={error} onRetry={() => refreshProfile()} />
      <ErrorAlert title="Unable to save profile" message={saveError} />

      {saveSuccess && (
        <div
          role="status"
          className="bg-light-success-container border border-light-outline-variant rounded-md px-gutter-md py-3 flex items-center gap-2.5 text-light-on-success-container font-label text-label-lg"
        >
          <Check className="w-4 h-4 shrink-0" strokeWidth={2} />
          <span>{saveSuccess}</span>
        </div>
      )}

      <section className="bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <div className="w-16 h-16 rounded-full bg-light-primary-container text-light-primary border border-light-outline-variant flex items-center justify-center font-display text-headline-lg shrink-0">
            {initials}
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-headline text-headline-md text-light-on-surface">{displayName}</h2>
              <StatusBadge label={profile?.account_status || 'Active'} variant="success" />
            </div>
            <p className="font-title text-title-md text-light-on-surface-variant">
              {profile?.job_title || 'AI Research Analyst'}
              {profile?.organization ? ` · ${profile.organization}` : ''}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant inline-flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>{profile?.email}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-body-sm text-light-on-surface-variant bg-light-surface-container-low border border-light-outline-variant px-3 py-2 rounded">
          <ShieldCheck className="w-4 h-4 text-light-primary shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>Workspace Member</span>
        </div>
      </section>

      <form id="profile-edit-form" onSubmit={handleSubmit} noValidate className="flex flex-col gap-gutter-lg">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          <section className="lg:col-span-6 bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
            <div className="flex items-center gap-2 border-b border-light-outline-variant pb-3">
              <User className="w-4 h-4 text-light-primary" strokeWidth={1.75} aria-hidden="true" />
              <h2 className="font-title text-title-lg text-light-on-surface">Personal Information</h2>
            </div>

            {editing ? (
              <div className="flex flex-col gap-gutter-md">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Full Name <span className="text-light-error">*</span>
                  </span>
                  <input
                    type="text"
                    name="full_name"
                    value={formState.full_name}
                    onChange={(e) => {
                      setFormState((p) => ({ ...p, full_name: e.target.value }))
                      if (fieldErrors.full_name) setFieldErrors((p) => ({ ...p, full_name: '' }))
                    }}
                    className={`w-full rounded border bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none ${
                      fieldErrors.full_name ? 'border-light-error' : 'border-light-outline-variant'
                    }`}
                  />
                  {fieldErrors.full_name && (
                    <span className="font-body text-body-sm text-light-error">{fieldErrors.full_name}</span>
                  )}
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Email Address <span className="text-light-error">*</span>
                  </span>
                  <input
                    type="email"
                    name="email"
                    value={formState.email}
                    onChange={(e) => {
                      setFormState((p) => ({ ...p, email: e.target.value }))
                      if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }))
                    }}
                    className={`w-full rounded border bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none ${
                      fieldErrors.email ? 'border-light-error' : 'border-light-outline-variant'
                    }`}
                  />
                  {fieldErrors.email && (
                    <span className="font-body text-body-sm text-light-error">{fieldErrors.email}</span>
                  )}
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Job Title <span className="text-light-error">*</span>
                  </span>
                  <input
                    type="text"
                    name="job_title"
                    value={formState.job_title}
                    onChange={(e) => {
                      setFormState((p) => ({ ...p, job_title: e.target.value }))
                      if (fieldErrors.job_title) setFieldErrors((p) => ({ ...p, job_title: '' }))
                    }}
                    className={`w-full rounded border bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none ${
                      fieldErrors.job_title ? 'border-light-error' : 'border-light-outline-variant'
                    }`}
                  />
                  {fieldErrors.job_title && (
                    <span className="font-body text-body-sm text-light-error">{fieldErrors.job_title}</span>
                  )}
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Organization <span className="text-light-on-surface-variant">(Optional)</span>
                  </span>
                  <input
                    type="text"
                    name="organization"
                    value={formState.organization}
                    onChange={(e) => setFormState((p) => ({ ...p, organization: e.target.value }))}
                    placeholder="Company or team name"
                    className="w-full rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>
              </div>
            ) : (
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-body-md">
                <div className="flex flex-col gap-1">
                  <dt className="font-label text-label-md text-light-on-surface-variant">Full Name</dt>
                  <dd className="font-title text-title-md text-light-on-surface">{profile?.full_name}</dd>
                </div>
                <div className="flex flex-col gap-1">
                  <dt className="font-label text-label-md text-light-on-surface-variant">Email Address</dt>
                  <dd className="font-body text-body-md text-light-on-surface break-all">{profile?.email}</dd>
                </div>
                <div className="flex flex-col gap-1">
                  <dt className="font-label text-label-md text-light-on-surface-variant">Job Title</dt>
                  <dd className="font-title text-title-md text-light-on-surface">{profile?.job_title}</dd>
                </div>
                <div className="flex flex-col gap-1">
                  <dt className="font-label text-label-md text-light-on-surface-variant">Organization</dt>
                  <dd className="font-body text-body-md text-light-on-surface inline-flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-slate-muted shrink-0" strokeWidth={1.75} />
                    <span>{profile?.organization || 'Not specified'}</span>
                  </dd>
                </div>
              </dl>
            )}
          </section>

          <section className="lg:col-span-6 bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
            <div className="flex items-center gap-2 border-b border-light-outline-variant pb-3">
              <MapPin className="w-4 h-4 text-light-primary" strokeWidth={1.75} aria-hidden="true" />
              <h2 className="font-title text-title-lg text-light-on-surface">Account Preferences</h2>
            </div>

            {editing ? (
              <div className="flex flex-col gap-gutter-md">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-light-on-surface">
                      Preferred Currency
                    </span>
                    <select
                      name="preferred_currency"
                      value={formState.preferred_currency}
                      onChange={(e) =>
                        setFormState((p) => ({ ...p, preferred_currency: e.target.value }))
                      }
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
                      Default Hiring Location
                    </span>
                    <input
                      type="text"
                      name="default_location"
                      value={formState.default_location}
                      onChange={(e) =>
                        setFormState((p) => ({ ...p, default_location: e.target.value }))
                      }
                      placeholder="e.g. Bengaluru, India"
                      className="w-full rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                    />
                  </label>
                </div>

                <div className="flex flex-col gap-2 pt-1">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Notification Preferences
                  </span>
                  <label className="flex items-center justify-between p-2.5 rounded border border-light-outline-variant bg-light-surface-container-low cursor-pointer">
                    <span className="font-body text-body-sm text-light-on-surface">
                      Research run completed alerts
                    </span>
                    <input
                      type="checkbox"
                      checked={formState.notification_preferences.research_completed}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          notification_preferences: {
                            ...p.notification_preferences,
                            research_completed: e.target.checked,
                          },
                        }))
                      }
                      className="rounded text-light-primary focus:ring-light-primary"
                    />
                  </label>
                  <label className="flex items-center justify-between p-2.5 rounded border border-light-outline-variant bg-light-surface-container-low cursor-pointer">
                    <span className="font-body text-body-sm text-light-on-surface">
                      Human clarification required prompts
                    </span>
                    <input
                      type="checkbox"
                      checked={formState.notification_preferences.clarification_needed}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          notification_preferences: {
                            ...p.notification_preferences,
                            clarification_needed: e.target.checked,
                          },
                        }))
                      }
                      className="rounded text-light-primary focus:ring-light-primary"
                    />
                  </label>
                  <label className="flex items-center justify-between p-2.5 rounded border border-light-outline-variant bg-light-surface-container-low cursor-pointer">
                    <span className="font-body text-body-sm text-light-on-surface">
                      Weekly market digest summary
                    </span>
                    <input
                      type="checkbox"
                      checked={formState.notification_preferences.weekly_digest}
                      onChange={(e) =>
                        setFormState((p) => ({
                          ...p,
                          notification_preferences: {
                            ...p.notification_preferences,
                            weekly_digest: e.target.checked,
                          },
                        }))
                      }
                      className="rounded text-light-primary focus:ring-light-primary"
                    />
                  </label>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1">
                    <dt className="font-label text-label-md text-light-on-surface-variant">
                      Preferred Currency
                    </dt>
                    <dd className="font-title text-title-md text-light-on-surface">
                      {profile?.preferred_currency}
                    </dd>
                  </div>
                  <div className="flex flex-col gap-1">
                    <dt className="font-label text-label-md text-light-on-surface-variant">
                      Default Hiring Location
                    </dt>
                    <dd className="font-title text-title-md text-light-on-surface">
                      {profile?.default_location || 'Not set'}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-col gap-2 pt-2 border-t border-light-outline-variant">
                  <span className="font-label text-label-md text-light-on-surface-variant">
                    Notification Preferences
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <StatusBadge
                      label={`Run Completed: ${profile?.notification_preferences?.research_completed ? 'On' : 'Off'}`}
                      variant={profile?.notification_preferences?.research_completed ? 'success' : 'neutral'}
                      showDot={false}
                    />
                    <StatusBadge
                      label={`Clarification Alerts: ${profile?.notification_preferences?.clarification_needed ? 'On' : 'Off'}`}
                      variant={profile?.notification_preferences?.clarification_needed ? 'success' : 'neutral'}
                      showDot={false}
                    />
                    <StatusBadge
                      label={`Weekly Digest: ${profile?.notification_preferences?.weekly_digest ? 'On' : 'Off'}`}
                      variant={profile?.notification_preferences?.weekly_digest ? 'success' : 'neutral'}
                      showDot={false}
                    />
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </form>

      <section className="bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <div className="flex items-center gap-2 border-b border-light-outline-variant pb-3">
          <Calendar className="w-4 h-4 text-light-primary" strokeWidth={1.75} aria-hidden="true" />
          <h2 className="font-title text-title-lg text-light-on-surface">Account Information</h2>
        </div>
        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
          <div className="flex flex-col gap-1">
            <dt className="font-label text-label-md text-light-on-surface-variant">Account Status</dt>
            <dd>
              <StatusBadge label={profile?.account_status || 'Active'} variant="success" />
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="font-label text-label-md text-light-on-surface-variant">
              Account Created
            </dt>
            <dd className="font-body text-body-md text-light-on-surface tabular-nums">
              {formatFormattedDate(profile?.created_at)}
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="font-label text-label-md text-light-on-surface-variant inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Last Login</span>
            </dt>
            <dd className="font-body text-body-md text-light-on-surface tabular-nums">
              {formatDateTime(profile?.last_login)}
            </dd>
          </div>
        </dl>
      </section>

      <section className="bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <div className="flex items-center gap-2 border-b border-light-outline-variant pb-3">
          <KeyRound className="w-4 h-4 text-light-primary" strokeWidth={1.75} aria-hidden="true" />
          <h2 className="font-title text-title-lg text-light-on-surface">Security &amp; Password</h2>
        </div>

        <ErrorAlert title="Unable to update password" message={passwordError} />

        {passwordSuccess && (
          <div
            role="status"
            className="bg-light-success-container border border-light-outline-variant rounded-md px-gutter-md py-3 flex items-center gap-2.5 text-light-on-success-container font-label text-label-lg"
          >
            <Check className="w-4 h-4 shrink-0" strokeWidth={2} />
            <span>{passwordSuccess}</span>
          </div>
        )}

        <form onSubmit={handlePasswordSubmit} noValidate className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-end">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg text-light-on-surface">Current Password</span>
            <input
              type="password"
              name="current_password"
              autoComplete="current-password"
              value={passwordForm.current_password}
              onChange={(e) => setPasswordForm((p) => ({ ...p, current_password: e.target.value }))}
              placeholder="Enter current password"
              className="w-full rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg text-light-on-surface">New Password</span>
            <input
              type="password"
              name="new_password"
              autoComplete="new-password"
              value={passwordForm.new_password}
              onChange={(e) => setPasswordForm((p) => ({ ...p, new_password: e.target.value }))}
              placeholder="At least 8 characters"
              className="w-full rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg text-light-on-surface">Confirm New Password</span>
            <input
              type="password"
              name="confirm_password"
              autoComplete="new-password"
              value={passwordForm.confirm_password}
              onChange={(e) => setPasswordForm((p) => ({ ...p, confirm_password: e.target.value }))}
              placeholder="Repeat new password"
              className="w-full rounded border border-light-outline-variant bg-light-surface px-3.5 py-2.5 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            />
          </label>

          <div className="md:col-span-3 flex items-center justify-between gap-gutter-md pt-1">
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Use a strong password of at least 8 characters. Active session remains authenticated.
            </p>
            <button
              type="submit"
              disabled={passwordSaving}
              className="inline-flex items-center gap-2 px-gutter-md py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-95 disabled:opacity-60 transition-opacity shadow-sm shrink-0"
            >
              {passwordSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <KeyRound className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>{passwordSaving ? 'Updating...' : 'Update Password'}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
