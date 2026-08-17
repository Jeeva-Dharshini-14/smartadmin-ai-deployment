import { useCallback, useEffect, useState } from 'react'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import { listConflicts, getRecommendations, simulateRecommendation, approveRecommendation } from '../services/conflicts'
import { ErrorState, LoadingState } from '../components/StatusBadge'
import ConfidenceGauge from '../components/ConfidenceGauge'
import { severityMeta } from '../utils/format'
import { useToast } from '../context/ToastContext'

function CandidateCard({ candidate, isPrimary, onApprove, onSimulate, busy }) {
  const [sim, setSim] = useState(null)
  const [simLoading, setSimLoading] = useState(false)

  async function handleSimulate() {
    setSimLoading(true)
    try {
      const result = await onSimulate(candidate.name)
      setSim(result)
    } finally {
      setSimLoading(false)
    }
  }

  return (
    <div className={`p-4 rounded-xl border mb-3 ${isPrimary ? 'border-primary bg-primarysoft/40' : 'border-line'}`}>
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2.5">
          <div className={`w-9 h-9 rounded-full flex items-center justify-center text-[12px] font-semibold font-display ${isPrimary ? 'bg-primary text-white' : 'bg-bg text-inksoft'}`}>
            {candidate.name.split(' ').map((n) => n[0]).join('').slice(0, 2)}
          </div>
          <div>
            <p className="text-[13.5px] font-semibold">{candidate.name}</p>
            {isPrimary && <span className="badge bg-ai text-white mt-0.5">AI Top Pick</span>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ConfidenceGauge value={candidate.match / 100} size={40} stroke={4.5} />
          <span className="font-mono-ui font-semibold text-[15px]">{candidate.match}%</span>
        </div>
      </div>
      <div className="flex flex-col gap-1 mb-3">
        {candidate.reasons.map((r, i) => (
          <p key={i} className="text-[12px] text-inksoft flex items-center gap-1.5">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#0C9B62" strokeWidth="2.6"><path d="M20 6L9 17l-5-5" /></svg>
            {r}
          </p>
        ))}
      </div>

      {sim && (
        <div className="mb-3 p-3 rounded-lg bg-aisoft border border-[#DCD2FF] text-[12px]">
          If approved: <strong>{sim.timetable_changes}</strong> timetable change(s) across {sim.affected_classes.join(', ')}.
          {' '}{sim.potential_conflicts > 0 ? `${sim.potential_conflicts} new conflict(s) would remain.` : 'No new conflicts introduced.'}
        </div>
      )}

      <div className="flex items-center gap-2">
        <button className="btn-ghost flex-1 !text-[12px]" disabled={simLoading} onClick={handleSimulate}>
          {simLoading ? 'Simulating…' : 'What if I approve this?'}
        </button>
        <button
          className={`${isPrimary ? 'btn-success' : 'btn-ghost'} flex-1 !text-[12px]`}
          disabled={busy}
          onClick={() => onApprove(candidate.name)}
        >
          {isPrimary ? 'Approve Resolution' : `Use ${candidate.name.split(' ')[0]} instead`}
        </button>
      </div>
    </div>
  )
}

export default function Recommendations() {
  const { refreshSummary } = useOutletContext()
  const [params, setParams] = useSearchParams()
  const [conflicts, setConflicts] = useState(null)
  const [recommendation, setRecommendation] = useState(null)
  // Same explicit state machine as ConflictCard — distinguishes "still
  // fetching" from "fetched, zero candidates" from "the request failed",
  // instead of collapsing all three into one indefinite "Calculating…".
  const [recStatus, setRecStatus] = useState('loading') // 'loading' | 'ready' | 'empty' | 'error'
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const toast = useToast()

  const activeId = params.get('conflict')

  function load(preserveActive) {
    setError(null)
    listConflicts('open').then((open) => {
      setConflicts(open)
      const validActive = preserveActive && open.find((c) => c.id === activeId)
      const target = validActive ? activeId : open[0]?.id
      if (target) setParams({ conflict: target }, { replace: true })
      else setParams({}, { replace: true })
    }).catch(setError)
  }

  useEffect(() => { load(true) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const fetchRecommendation = useCallback(() => {
    if (!activeId) {
      setRecommendation(null)
      return
    }
    setRecStatus('loading')
    getRecommendations(activeId)
      .then((r) => {
        setRecommendation(r)
        setRecStatus(r?.candidates?.length ? 'ready' : 'empty')
      })
      .catch(() => setRecStatus('error'))
  }, [activeId])

  useEffect(() => { fetchRecommendation() }, [fetchRecommendation])

  async function handleSimulate(candidateName) {
    return simulateRecommendation(activeId, candidateName)
  }

  async function handleApprove(candidateName) {
    setBusy(true)
    try {
      const result = await approveRecommendation(activeId, candidateName)
      toast.push(`Resolved — ${result.candidate.name} covered ${result.slots_updated} period(s)`, 'success')
      refreshSummary()
      load(false)
    } catch (err) {
      toast.push(err?.response?.data?.detail || 'Could not approve this resolution', 'error')
    } finally {
      setBusy(false)
    }
  }

  if (error) return <ErrorState message={error.message} onRetry={() => load(false)} />
  if (!conflicts) return <LoadingState label="Loading recommendations…" />

  const active = conflicts.find((c) => c.id === activeId)

  return (
    <div className="grid grid-cols-4 gap-5">
      <div className="col-span-1">
        <p className="text-[11px] font-semibold text-inkfaint uppercase tracking-wide mb-2 px-1">Pending ({conflicts.length})</p>
        {conflicts.length === 0 && <p className="text-[13px] text-inkfaint p-3">No pending recommendations — all resolved.</p>}
        {conflicts.map((c) => {
          const sev = severityMeta(c.severity)
          return (
            <button
              key={c.id}
              onClick={() => setParams({ conflict: c.id })}
              className={`w-full text-left p-3 rounded-xl border mb-2 transition-colors ${
                c.id === activeId ? 'border-primary bg-primarysoft/50' : 'border-line hover:bg-bg'
              }`}
            >
              <p className="text-[13px] font-medium leading-snug">{c.title}</p>
              <span className={`badge ${sev.badge} mt-1.5`}>{sev.label}</span>
            </button>
          )
        })}
      </div>

      <div className="col-span-3">
        {!active ? (
          <div className="card p-10 flex items-center justify-center text-inkfaint text-[13px]">Select a conflict to view AI recommendations</div>
        ) : (
          <div className="card p-5">
            <div className="flex items-center gap-2 mb-1">
              <span className={`badge ${severityMeta(active.severity).badge}`}>{severityMeta(active.severity).label}</span>
              <p className="font-display font-semibold text-[15px]">{active.title}</p>
            </div>
            <div className="grid grid-cols-2 gap-3 my-4">
              <div className="p-3 rounded-lg bg-bg"><p className="text-[10.5px] font-semibold text-inkfaint uppercase mb-1">Problem</p><p className="text-[12.5px]">{active.problem}</p></div>
              <div className="p-3 rounded-lg bg-bg"><p className="text-[10.5px] font-semibold text-inkfaint uppercase mb-1">Impact</p><p className="text-[12.5px]">{active.impact}</p></div>
            </div>
            <p className="text-[11px] font-semibold text-inkfaint uppercase tracking-wide mb-2.5">Ranked Candidates</p>
            {recStatus === 'loading' && (
              <p className="text-[12.5px] text-inkfaint flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full border-2 border-primary border-t-transparent animate-spin inline-block" />
                Calculating recommendations…
              </p>
            )}
            {recStatus === 'error' && (
              <p className="text-[12.5px] text-critical flex items-center gap-2">
                Couldn&rsquo;t load recommendations for this conflict.
                <button className="underline font-medium" onClick={fetchRecommendation}>Retry</button>
              </p>
            )}
            {recStatus === 'empty' && (
              <p className="text-[12.5px] text-warning">
                No compatible substitute found for this subject — every other teacher of this subject is
                unavailable or none exists on the roster. Manual reassignment required.
              </p>
            )}
            {recStatus === 'ready' && recommendation.candidates.map((c, i) => (
              <CandidateCard
                key={c.teacher_id}
                candidate={c}
                isPrimary={i === 0}
                onApprove={handleApprove}
                onSimulate={handleSimulate}
                busy={busy}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
