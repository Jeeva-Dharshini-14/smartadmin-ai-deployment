import { useEffect, useState } from 'react'
import { listActivity } from '../services/activity'
import { ErrorState, LoadingState } from '../components/StatusBadge'
import { formatTimestamp } from '../utils/format'

export default function Activity() {
  const [items, setItems] = useState(null)
  const [error, setError] = useState(null)

  function load() {
    setError(null)
    listActivity(100).then(setItems).catch(setError)
  }

  useEffect(() => { load() }, [])

  if (error) return <ErrorState message={error.message} onRetry={load} />
  if (!items) return <LoadingState label="Loading activity…" />

  return (
    <div className="card p-2">
      {items.length === 0 && <p className="text-[13px] text-inkfaint p-4">No activity recorded yet.</p>}
      {items.map((a) => (
        <div key={a.id} className="flex gap-3.5 items-start p-3.5 border-b border-linesoft last:border-0">
          <div className="w-8 h-8 rounded-full bg-bg flex items-center justify-center shrink-0">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#2954E3" strokeWidth="2">
              <circle cx="12" cy="12" r="4" />
            </svg>
          </div>
          <div className="flex-1">
            <p className="text-[13.5px]">{a.text}</p>
            <p className="text-[11px] text-inkfaint font-mono-ui mt-0.5">
              {formatTimestamp(a.timestamp)} · {a.user}
            </p>
          </div>
        </div>
      ))}
    </div>
  )
}
