import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, setUnauthorizedHandler } from '../services/api.js'

const ProfileContext = createContext(null)

export function ProfileProvider({ children }) {
  const [profile, setProfile] = useState(null)
  const [authenticated, setAuthenticated] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const syncDefaultsToLocal = useCallback((nextProfile) => {
    if (!nextProfile) return
    try {
      const existing = JSON.parse(localStorage.getItem('tms_defaults') || '{}')
      localStorage.setItem(
        'tms_defaults',
        JSON.stringify({
          ...existing,
          currency: nextProfile.preferred_currency || existing.currency || 'INR',
          defaultLocation: nextProfile.default_location || existing.defaultLocation || '',
        })
      )
      if (nextProfile.email) {
        localStorage.setItem('tms_last_email', nextProfile.email)
      }
    } catch {
      return
    }
  }, [])

  const clearAuthLocal = useCallback(() => {
    localStorage.removeItem('tms_session_token')
    setAuthenticated(false)
    setProfile(null)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(clearAuthLocal)
    return () => setUnauthorizedHandler(null)
  }, [clearAuthLocal])

  const loadSession = useCallback(async (signal) => {
    const token = localStorage.getItem('tms_session_token')
    if (!token) {
      if (!signal?.aborted) {
        setAuthenticated(false)
        setProfile(null)
        setLoading(false)
      }
      return
    }
    setLoading(true)
    setError('')
    try {
      const session = await api.getSession(signal)
      if (signal?.aborted) return
      if (session.authenticated && session.profile) {
        setAuthenticated(true)
        setProfile(session.profile)
        syncDefaultsToLocal(session.profile)
      } else {
        clearAuthLocal()
      }
    } catch (err) {
      if (!signal?.aborted && err.name !== 'AbortError') {
        clearAuthLocal()
        setError(err.message || 'Unable to verify authentication session.')
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false)
      }
    }
  }, [clearAuthLocal, syncDefaultsToLocal])

  useEffect(() => {
    const controller = new AbortController()
    loadSession(controller.signal)
    return () => controller.abort()
  }, [loadSession])

  const saveProfile = useCallback(async (payload) => {
    const updated = await api.updateProfile(payload)
    setProfile(updated)
    syncDefaultsToLocal(updated)
    return updated
  }, [syncDefaultsToLocal])

  const changePassword = useCallback(async (currentPassword, newPassword) => {
    return api.changePassword(currentPassword, newPassword)
  }, [])

  const signIn = useCallback(async (email, password) => {
    const session = await api.login(email, password)
    if (session.session_token) {
      localStorage.setItem('tms_session_token', session.session_token)
    }
    setError('')
    setAuthenticated(true)
    setProfile(session.profile)
    syncDefaultsToLocal(session.profile)
    return session
  }, [syncDefaultsToLocal])

  const register = useCallback(async (payload) => {
    const session = await api.register(payload)
    if (session.session_token) {
      localStorage.setItem('tms_session_token', session.session_token)
    }
    setError('')
    setAuthenticated(true)
    setProfile(session.profile)
    syncDefaultsToLocal(session.profile)
    return session
  }, [syncDefaultsToLocal])

  const signOut = useCallback(async () => {
    const token = localStorage.getItem('tms_session_token')
    try {
      await api.logout(token)
    } finally {
      clearAuthLocal()
    }
  }, [clearAuthLocal])

  const value = useMemo(
    () => ({
      profile,
      authenticated,
      loading,
      error,
      refreshProfile: loadSession,
      saveProfile,
      changePassword,
      signIn,
      register,
      signOut,
    }),
    [profile, authenticated, loading, error, loadSession, saveProfile, changePassword, signIn, register, signOut]
  )

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>
}

export function useProfile() {
  const ctx = useContext(ProfileContext)
  if (!ctx) {
    throw new Error('useProfile must be used inside ProfileProvider')
  }
  return ctx
}
