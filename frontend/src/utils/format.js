export function initials(name = '') {
  return name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
}

export function confidenceTone(c /* 0-1 */) {
  const pct = c * 100
  if (pct >= 90) return { text: 'text-success', bg: 'bg-successsoft', stroke: '#0C9B62' }
  if (pct >= 70) return { text: 'text-warning', bg: 'bg-warningsoft', stroke: '#D97706' }
  return { text: 'text-critical', bg: 'bg-criticalsoft', stroke: '#DC2626' }
}

export function formatPct(c /* 0-1 */) {
  return `${Math.round(c * 100)}%`
}

export function formatTimestamp(iso) {
  if (!iso) return ''
  try {
    const d = new Date(iso)
    const now = new Date()
    const sameDay = d.toDateString() === now.toDateString()
    const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
    if (sameDay) return `Today, ${time}`
    const yest = new Date(now)
    yest.setDate(now.getDate() - 1)
    if (d.toDateString() === yest.toDateString()) return `Yesterday, ${time}`
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + `, ${time}`
  } catch {
    return iso
  }
}

export function severityMeta(sev) {
  if (sev === 'critical') return { label: 'Critical', badge: 'bg-criticalsoft text-critical', ring: 'border-l-critical', icon: '⚠' }
  if (sev === 'warning') return { label: 'Warning', badge: 'bg-warningsoft text-warning', ring: 'border-l-warning', icon: '⚠' }
  return { label: 'Resolved', badge: 'bg-successsoft text-success', ring: 'border-l-success', icon: '✓' }
}

export function statusBadgeClass(status) {
  const map = {
    processing: 'bg-aisoft text-ai',
    review_required: 'bg-warningsoft text-warning',
    verified: 'bg-successsoft text-success',
    rejected: 'bg-criticalsoft text-critical',
  }
  return map[status] || 'bg-bg text-inksoft'
}

export function statusLabel(status) {
  const map = {
    processing: 'Processing',
    review_required: 'Review Required',
    verified: 'Verified',
    rejected: 'Rejected',
  }
  return map[status] || status
}

export function docTypeLabel(type) {
  const map = {
    leave: 'Leave Application',
    admission: 'Admission Form',
    fee_receipt: 'Fee Receipt',
    transfer_certificate: 'Transfer Certificate',
  }
  return map[type] || type
}
