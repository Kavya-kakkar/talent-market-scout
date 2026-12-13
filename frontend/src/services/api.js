const RAW_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '')
let onUnauthorizedCallback = null

export function setUnauthorizedHandler(handler) {
  onUnauthorizedCallback = handler
}

export function buildApiUrl(path) {
  const normalized = path.startsWith('/') ? path : `/${path}`
  return `${RAW_BASE}${normalized}`
}

async function requestJson(path, options = {}) {
  const sessionToken = localStorage.getItem('tms_session_token')
  const authHeaders = sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}
  const response = await fetch(buildApiUrl(path), {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
      ...(options.headers || {}),
    },
  })

  let body = null
  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    body = await response.json()
  } else {
    body = await response.text()
  }

  if (!response.ok) {
    if (response.status === 401 && !options.skipAuthReset && onUnauthorizedCallback) {
      onUnauthorizedCallback()
    }
    const detail =
      (body && typeof body === 'object' && (body.detail || body.message)) ||
      (typeof body === 'string' && body) ||
      `Request failed with status ${response.status}`
    const error = new Error(typeof detail === 'string' ? detail : JSON.stringify(detail))
    error.status = response.status
    throw error
  }

  return body
}

export const api = {
  getHealth(signal) {
    return requestJson('/api/health', { signal })
  },

  getSession(signal) {
    return requestJson('/api/auth/session', { signal, skipAuthReset: true })
  },

  register(payload) {
    return requestJson('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
      skipAuthReset: true,
    })
  },

  login(email, password) {
    return requestJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      skipAuthReset: true,
    })
  },

  logout(sessionToken) {
    return requestJson('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ session_token: sessionToken || null }),
      skipAuthReset: true,
    })
  },

  changePassword(currentPassword, newPassword) {
    return requestJson('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    })
  },

  getProfile(signal) {
    return requestJson('/api/profile', { signal })
  },

  updateProfile(payload) {
    return requestJson('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  startResearch(payload) {
    return requestJson('/api/research/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  resumeResearch(threadId, answers) {
    return requestJson(`/api/research/${encodeURIComponent(threadId)}/resume`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    })
  },

  getResearchRun(threadId, signal) {
    return requestJson(`/api/research/${encodeURIComponent(threadId)}`, { signal })
  },

  listResearchRuns(signal) {
    return requestJson('/api/research', { signal })
  },

  getDashboardOverview(signal) {
    return requestJson('/api/dashboard/overview', { signal })
  },

  listReports(params = {}, signal) {
    const query = new URLSearchParams()
    if (params.q) query.set('q', params.q)
    if (params.location) query.set('location', params.location)
    if (params.role) query.set('role', params.role)
    if (params.outlook) query.set('outlook', params.outlook)
    if (params.days) query.set('days', String(params.days))
    const qs = query.toString()
    return requestJson(`/api/reports${qs ? `?${qs}` : ''}`, { signal })
  },

  getReport(reportId, signal) {
    return requestJson(`/api/reports/${encodeURIComponent(reportId)}`, { signal })
  },

  async downloadReportExport(reportId, format) {
    const sessionToken = localStorage.getItem('tms_session_token')
    const url = buildApiUrl(
      `/api/reports/${encodeURIComponent(reportId)}/export?format=${encodeURIComponent(format)}`
    )
    const response = await fetch(url, {
      headers: sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {},
    })
    if (response.status === 401 && onUnauthorizedCallback) {
      onUnauthorizedCallback()
    }
    if (!response.ok) {
      throw new Error(`Export failed (${response.status})`)
    }
    const text = await response.text()
    const disposition = response.headers.get('content-disposition') || ''
    const match = /filename="?([^"]+)"?/i.exec(disposition)
    const fallbackName = `${reportId}_brief.${format === 'markdown' ? 'md' : 'json'}`
    return {
      filename: match ? match[1] : fallbackName,
      content: text,
      mimeType: format === 'markdown' ? 'text/markdown;charset=utf-8' : 'application/json;charset=utf-8',
    }
  },

  getSkillsIntelligence(params = {}, signal) {
    const query = new URLSearchParams()
    if (params.role) query.set('role', params.role)
    if (params.location) query.set('location', params.location)
    if (params.seniority) query.set('seniority', params.seniority)
    const qs = query.toString()
    return requestJson(`/api/intelligence/skills${qs ? `?${qs}` : ''}`, { signal })
  },

  getSalaryInsights(params = {}, signal) {
    const query = new URLSearchParams()
    if (params.role) query.set('role', params.role)
    if (params.location) query.set('location', params.location)
    if (params.currency) query.set('currency', params.currency)
    const qs = query.toString()
    return requestJson(`/api/intelligence/salaries${qs ? `?${qs}` : ''}`, { signal })
  },
}

export function subscribeToResearchStream(threadId, onUpdate, onError) {
  const sessionToken = localStorage.getItem('tms_session_token') || ''
  const tokenParam = sessionToken ? `?token=${encodeURIComponent(sessionToken)}` : ''
  const url = buildApiUrl(`/api/research/${encodeURIComponent(threadId)}/stream${tokenParam}`)
  const eventSource = new EventSource(url)

  eventSource.addEventListener('status', (event) => {
    try {
      const parsed = JSON.parse(event.data)
      onUpdate(parsed)
      if (
        parsed.status === 'completed' ||
        parsed.status === 'failed' ||
        parsed.status === 'awaiting_clarification'
      ) {
        eventSource.close()
      }
    } catch (err) {
      if (onError) onError(err)
    }
  })

  eventSource.onerror = (err) => {
    eventSource.close()
    if (onError) onError(err)
  }

  return () => {
    eventSource.close()
  }
}
