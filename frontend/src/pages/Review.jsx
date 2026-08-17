import { useEffect, useState } from 'react'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import { listDocuments, rejectDocument, verifyDocument } from '../services/documents'
import { LoadingState, ErrorState } from '../components/StatusBadge'
import ConfidenceGauge from '../components/ConfidenceGauge'
import { docTypeLabel, formatPct, formatTimestamp } from '../utils/format'
import { useToast } from '../context/ToastContext'

const CONFIDENCE_THRESHOLD = 0.85

export default function Review() {
  const { refreshSummary } = useOutletContext()
  const [docs, setDocs] = useState(null)
  const [error, setError] = useState(null)
  const [params, setParams] = useSearchParams()
  const [edits, setEdits] = useState({}) // { [docId]: { [fieldKey]: value } }
  const [busy, setBusy] = useState(false)
  const toast = useToast()

  const activeId = params.get('doc')

  function load(preserveActive) {
    setError(null)
    listDocuments()
      .then((all) => {
        const queue = all.filter((d) => d.status !== 'verified' && d.status !== 'rejected')
        setDocs(queue)
        if (!preserveActive || !queue.find((d) => d.id === activeId)) {
          if (queue[0]) setParams({ doc: queue[0].id }, { replace: true })
        }
      })
      .catch(setError)
  }

  useEffect(() => { load(true) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <ErrorState message={error.message} onRetry={() => load(false)} />
  if (!docs) return <LoadingState label="Loading review queue…" />

  const active = docs.find((d) => d.id === activeId) || null

  function fieldValue(doc, field) {
    return edits[doc.id]?.[field.key] ?? field.value
  }

  function handleEdit(doc, key, value) {
    setEdits((e) => ({ ...e, [doc.id]: { ...e[doc.id], [key]: value } }))
  }

  async function handleVerify(doc) {
    setBusy(true)
    try {
      const edited = edits[doc.id] || {}
      const editList = Object.entries(edited).map(([key, value]) => ({ key, value }))
      const result = await verifyDocument(doc.id, editList)
      toast.push(`${doc.file_name} verified and saved to records`, 'success')
      if (result.conflict) {
        toast.push(`Conflict detected: ${result.conflict.impact}`, 'error')
      }
      refreshSummary()
      load(false)
    } catch (err) {
      toast.push(err?.response?.data?.detail || 'Could not verify this document', 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleReject(doc) {
    setBusy(true)
    try {
      await rejectDocument(doc.id)
      toast.push(`${doc.file_name} rejected`, 'error')
      refreshSummary()
      load(false)
    } catch (err) {
      toast.push(err?.response?.data?.detail || 'Could not reject this document', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid grid-cols-4 gap-5">
      <div className="col-span-1">
        <p className="text-[11px] font-semibold text-inkfaint uppercase tracking-wide mb-2 px-1">Pending ({docs.length})</p>
        {docs.length === 0 && <p className="text-[13px] text-inkfaint p-3">Queue is empty — every document is verified.</p>}
        {docs.map((d) => (
          <button
            key={d.id}
            onClick={() => setParams({ doc: d.id })}
            className={`w-full text-left p-3 rounded-xl border mb-2 transition-colors ${
              d.id === activeId ? 'border-primary bg-primarysoft/50' : 'border-line hover:bg-bg'
            }`}
          >
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-medium">{d.file_name}</p>
              <span className="badge bg-warningsoft text-warning">{d.status === 'review_required' ? 'Review' : d.status}</span>
            </div>
            <p className="text-[11.5px] text-inkfaint mt-1">{docTypeLabel(d.type)} · {formatTimestamp(d.uploaded_at)}</p>
          </button>
        ))}
      </div>

      <div className="col-span-3">
        {!active ? (
          <div className="card p-10 flex items-center justify-center text-inkfaint text-[13px]">Select a document to review</div>
        ) : (
          <div className="card p-5">
            <div className="flex items-start justify-between mb-4 pb-4 border-b border-linesoft">
              <div>
                <p className="font-display font-semibold text-[15px]">{active.file_name}</p>
                <p className="text-[12px] text-inkfaint mt-0.5">{docTypeLabel(active.type)} · Uploaded {formatTimestamp(active.uploaded_at)}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="badge bg-aisoft text-ai">AI Extracted{active.extraction_fallback ? ' (dev fallback)' : ''}</span>
              </div>
            </div>

            <p className="text-[11px] font-semibold text-inkfaint uppercase tracking-wide mb-2.5">Extracted Fields</p>
            {active.fields.map((f) => {
              const needsReview = f.confidence < CONFIDENCE_THRESHOLD
              return (
                <div
                  key={f.key}
                  className={`flex items-center justify-between gap-4 p-3.5 rounded-xl border mb-2.5 ${
                    needsReview ? 'border-warning/40 bg-warningsoft/40' : 'border-linesoft'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <ConfidenceGauge value={f.confidence} size={36} stroke={4} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold text-inkfaint uppercase tracking-wide">{f.label}</p>
                      <input
                        value={fieldValue(active, f)}
                        onChange={(e) => handleEdit(active, f.key, e.target.value)}
                        className="text-[14px] font-medium bg-transparent border-none outline-none w-full focus-visible:ring-2 focus-visible:ring-primary rounded"
                      />
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className={`font-mono-ui text-[12.5px] font-semibold ${needsReview ? 'text-warning' : 'text-success'}`}>
                      {formatPct(f.confidence)}
                    </span>
                    <p className={`text-[10.5px] font-medium ${needsReview ? 'text-warning' : 'text-success'}`}>
                      {needsReview ? 'Review Required' : 'Looks good'}
                    </p>
                  </div>
                </div>
              )
            })}

            <div className="flex items-center justify-between mt-4 pt-4 border-t border-linesoft">
              <p className="text-[11.5px] text-inkfaint">AI assists extraction — nothing updates school records until you verify.</p>
              <div className="flex items-center gap-2">
                <button className="btn-danger-ghost" disabled={busy} onClick={() => handleReject(active)}>Reject</button>
                <button className="btn-success" disabled={busy} onClick={() => handleVerify(active)}>Verify &amp; Save</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
