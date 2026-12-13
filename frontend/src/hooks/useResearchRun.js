import { useCallback, useEffect, useState } from 'react'
import { api, subscribeToResearchStream } from '../services/api.js'

export function useResearchRun(threadId) {
  const [run, setRun] = useState(null)
  const [loading, setLoading] = useState(Boolean(threadId))
  const [error, setError] = useState('')

  const fetchLatest = useCallback(async (signal) => {
    if (!threadId) return null
    const data = await api.getResearchRun(threadId, signal)
    setRun(data)
    return data
  }, [threadId])

  useEffect(() => {
    if (!threadId) {
      setLoading(false)
      setRun(null)
      return undefined
    }

    const controller = new AbortController()
    let unsubscribe = () => {}
    let pollTimer = null
    let isMounted = true

    setLoading(true)
    setError('')

    fetchLatest(controller.signal)
      .then((initial) => {
        if (!isMounted || !initial) return
        setLoading(false)
        if (initial.status === 'running') {
          unsubscribe = subscribeToResearchStream(
            threadId,
            (update) => {
              if (!isMounted) return
              setRun(update)
              if (update.status !== 'running' && pollTimer) {
                clearInterval(pollTimer)
                pollTimer = null
              }
            },
            () => {
              if (!isMounted || pollTimer) return
              pollTimer = setInterval(() => {
                fetchLatest().then((latest) => {
                  if (latest && latest.status !== 'running' && pollTimer) {
                    clearInterval(pollTimer)
                    pollTimer = null
                  }
                }).catch(() => {})
              }, 1500)
            }
          )
        }
      })
      .catch((err) => {
        if (!isMounted || err.name === 'AbortError') return
        setError(err.message || 'Failed to load workflow status.')
        setLoading(false)
      })

    return () => {
      isMounted = false
      controller.abort()
      unsubscribe()
      if (pollTimer) clearInterval(pollTimer)
    }
  }, [threadId, fetchLatest])

  return { run, loading, error, refresh: fetchLatest }
}
