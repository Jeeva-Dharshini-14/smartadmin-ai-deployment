import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { listConflicts } from '../services/conflicts'
import ConflictCard from '../components/ConflictCard'
import { EmptyState, ErrorState, LoadingState } from '../components/StatusBadge'

export default function Conflicts() {
  const { refreshSummary } = useOutletContext()
  const [conflicts, setConflicts] = useState(null)
  const [error, setError] = useState(null)

  function load() {
    setError(null)
    listConflicts().then(setConflicts).catch(setError)
  }

  useEffect(() => { load() }, [])

  if (error) return <ErrorState message={error.message} onRetry={load} />
  if (!conflicts) return <LoadingState label="Loading conflicts…" />

  const open = conflicts.filter((c) => c.status === 'open')
  const resolved = conflicts.filter((c) => c.status === 'resolved')

  function handleResolved() {
    load()
    refreshSummary()
  }

  return (
    <div>
      <div className="mb-6">
        <p className="text-[11px] font-semibold text-inkfaint uppercase tracking-wide mb-3">Open ({open.length})</p>
        <div className="flex flex-col gap-3">
          {open.length === 0 ? (
            <EmptyState title="No open conflicts" sub="Everything is running smoothly." />
          ) : (
            open.map((c) => <ConflictCard key={c.id} conflict={c} onResolved={handleResolved} />)
          )}
        </div>
      </div>
      <div>
        <p className="text-[11px] font-semibold text-inkfaint uppercase tracking-wide mb-3">Resolved ({resolved.length})</p>
        <div className="flex flex-col gap-3">
          {resolved.map((c) => <ConflictCard key={c.id} conflict={c} showActions={false} />)}
        </div>
      </div>
    </div>
  )
}
