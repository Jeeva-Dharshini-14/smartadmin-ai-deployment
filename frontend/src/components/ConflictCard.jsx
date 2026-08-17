import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { approveRecommendation, getRecommendations } from '../services/conflicts'
import { severityMeta } from '../utils/format'
import { useToast } from '../context/ToastContext'

export default function ConflictCard({ conflict, onResolved, showActions = true }) {
  // Explicit state machine instead of a single nullable `recommendation` —
  // that collapsed "still loading", "loaded with zero candidates", and
  // "request failed" into one indistinguishable UI state, which is why
  // conflicts with no viable substitute (e.g. the only teacher of a
  // subject being the one who's absent) got stuck showing
  // "Calculating recommendation…" forever.
  const [recStatus, setRecStatus] = useState('loading') // 'loading' | 'ready' | 'empty' | 'error'
  const [recommendation, setRecommendation] = useState(null)
  const [approving, setApproving] = useState(false)
  const navigate = useNavigate()
  const toast = useToast()
  const sev = severityMeta(conflict.severity)
  const isOpen = conflict.status === 'open'

  const fetchRecommendation = useCallback(() => {
    if (!isOpen) return
    setRecStatus('loading')
    getRecommendations(conflict.id)
      .then((r) => {
        setRecommendation(r)
        setRecStatus(r?.candidates?.length ? 'ready' : 'empty')
      })
      .catch(() => setRecStatus('error'))
  }, [conflict.id, isOpen])

  useEffect(() => {
    fetchRecommendation()
  }, [fetchRecommendation])

  const topCandidate = recommendation?.candidates?.[0]

  async function handleApprove() {
    setApproving(true)
    try {
      const result = await approveRecommendation(conflict.id)
      toast.push(`Resolved — ${result.candidate.name} covered ${result.slots_updated} period(s)`, 'success')
      onResolved?.(result)
    } catch (err) {
      toast.push(err?.response?.data?.detail || 'Could not approve this resolution', 'error')
    } finally {
      setApproving(false)
    }
  }

  return (
    <div className={`card border-l-[3px] ${sev.ring} p-4`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="text-[15px] mt-0.5">{sev.icon}</span>
          <div>
            <p className="text-[13.5px] font-semibold leading-snug">{conflict.title}</p>
            <p className="text-[12px] text-inksoft mt-1">
              <span className="font-medium text-inkfaint">Problem:</span> {conflict.problem}
            </p>
            <p className="text-[12px] text-inksoft mt-0.5">
              <span className="font-medium text-inkfaint">Impact:</span> {conflict.impact}
            </p>
          </div>
        </div>
        <span className={`badge ${sev.badge} shrink-0`}>{isOpen ? 'Open' : 'Resolved'}</span>
      </div>

      {isOpen && showActions && (
        <div className="mt-3 pl-6 flex items-center justify-between rounded-lg bg-primarysoft/60 border border-[#D7E2FF] px-3 py-2.5 flex-wrap gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="badge bg-ai text-white shrink-0">AI Recommended</span>
            {recStatus === 'loading' && (
              <span className="text-[12px] text-inkfaint flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full border-2 border-primary border-t-transparent animate-spin inline-block" />
                Calculating recommendation…
              </span>
            )}
            {recStatus === 'error' && (
              <span className="text-[12px] text-critical flex items-center gap-1.5">
                Couldn&rsquo;t load a recommendation.
                <button className="underline font-medium" onClick={fetchRecommendation}>Retry</button>
              </span>
            )}
            {recStatus === 'empty' && (
              <span className="text-[12px] text-warning">
                No suitable substitute found for this subject — manual reassignment required.
              </span>
            )}
            {recStatus === 'ready' && topCandidate && (
              <>
                <span className="text-[13px] font-semibold truncate">{topCandidate.name}</span>
                <span className="font-mono-ui text-[11.5px] text-inkfaint shrink-0">{topCandidate.match}% match</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              className="btn-ghost !py-1.5 !px-3 !text-[12px]"
              onClick={() => navigate(`/recommendations?conflict=${conflict.id}`)}
            >
              Why this?
            </button>
            <button
              className="btn-success !py-1.5 !px-3 !text-[12px]"
              disabled={recStatus !== 'ready' || !topCandidate || approving}
              onClick={handleApprove}
            >
              {approving ? 'Approving…' : 'Approve Resolution'}
            </button>
          </div>
        </div>
      )}

      {!isOpen && (
        <div className="mt-3 pl-6 text-[12px] text-success flex items-center gap-1.5">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#0C9B62" strokeWidth="2.4">
            <path d="M20 6L9 17l-5-5" />
          </svg>
          {conflict.resolved_note || 'Resolved'}
        </div>
      )}
    </div>
  )
}
