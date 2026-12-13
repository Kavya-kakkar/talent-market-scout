export function getInitials(fullName) {
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'K'
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function formatCurrency(amount, currency = 'INR', compact = true) {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) {
    return 'Undisclosed'
  }
  const value = Number(amount)
  const code = (currency || 'INR').toUpperCase()
  if (code === 'INR') {
    if (compact && value >= 100000) {
      const lpa = value / 100000
      return `₹${Number.isInteger(lpa) ? lpa.toFixed(1) : lpa.toFixed(1)} LPA`
    }
    return `₹${Math.round(value).toLocaleString('en-IN')}`
  }
  const symbolMap = {
    USD: '$',
    GBP: '£',
    EUR: '€',
    AUD: 'A$',
    CAD: 'C$',
    SGD: 'S$',
  }
  const symbol = symbolMap[code] || `${code} `
  if (compact && value >= 1000 && code !== 'INR') {
    return `${symbol}${Math.round(value).toLocaleString('en-US')}`
  }
  return `${symbol}${Math.round(value).toLocaleString('en-US')}`
}

export function formatShortCurrency(amount, currency = 'INR') {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) {
    return 'N/A'
  }
  const value = Number(amount)
  const code = (currency || 'INR').toUpperCase()
  if (code === 'INR') {
    if (value >= 100000) {
      return `₹${(value / 100000).toFixed(1)}L`
    }
    return `₹${Math.round(value / 1000)}k`
  }
  const symbolMap = { USD: '$', GBP: '£', EUR: '€', AUD: 'A$', CAD: 'C$', SGD: 'S$' }
  const symbol = symbolMap[code] || `${code} `
  if (value >= 1000) {
    return `${symbol}${Math.round(value / 1000)}k`
  }
  return `${symbol}${Math.round(value)}`
}

export function formatRelativeDate(isoString) {
  if (!isoString) return 'Just now'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return isoString
  const diffMs = Date.now() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  const diffHours = Math.floor(diffMins / 60)
  if (diffHours < 24) return `${diffHours} hour${diffHours === 1 ? '' : 's'} ago`
  const diffDays = Math.floor(diffHours / 24)
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 7) return `${diffDays} days ago`
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function formatFormattedDate(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return isoString
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function downloadTextFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function getOutlookVariant(outlook) {
  const norm = (outlook || '').toLowerCase()
  if (norm === 'favourable') return 'success'
  if (norm === 'hard to fill') return 'error'
  return 'warning'
}

export function getConfidenceVariant(level) {
  const norm = (level || '').toLowerCase()
  if (norm === 'high') return 'success'
  if (norm === 'medium') return 'warning'
  return 'error'
}
