import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { listDocuments } from '../services/documents'
import { StatusBadge, LoadingState, ErrorState, EmptyState } from '../components/StatusBadge'
import ConfidenceGauge from '../components/ConfidenceGauge'
import { docTypeLabel, formatPct, formatTimestamp } from '../utils/format'

export default function Documents() {
  const [docs, setDocs] = useState(null)
  const [error, setError] = useState(null)
  const navigate = useNavigate()

  function load() {
    setError(null)
    listDocuments().then(setDocs).catch(setError)
  }

  useEffect(() => { load() }, [])

  if (error) return <ErrorState message={error.message} onRetry={load} />
  if (!docs) return <LoadingState label="Loading documents…" />

  return (
    <div>
      <div className="card p-6 mb-6 border-dashed border-2 border-[#C9D4EE] bg-primarysoft/30 flex flex-col items-center text-center">
        <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center mb-3">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.2">
            <path d="M12 3v12M6 9l6-6 6 6M4 21h16" />
          </svg>
        </div>
        <p className="font-display font-semibold text-[15px]">Upload a document to get started</p>
        <p className="text-[12.5px] text-inkfaint mt-1">
          Leave applications, admission forms, fee receipts, transfer certificates &amp; more — use the
          &ldquo;Upload Document&rdquo; button above.
        </p>
      </div>

      {docs.length === 0 ? (
        <EmptyState title="No documents yet" sub="Uploaded documents will appear here." />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full data-table">
            <thead>
              <tr>
                <th>Document</th>
                <th>Upload Date</th>
                <th>Status</th>
                <th>Confidence</th>
                <th>Verification</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {docs.map((d) => (
                <tr key={d.id}>
                  <td>
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-primarysoft text-primary flex items-center justify-center">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                          <path d="M7 3h7l5 5v13H7V3z" />
                          <path d="M14 3v5h5" />
                        </svg>
                      </div>
                      <div>
                        <p className="font-medium">{d.file_name}</p>
                        <p className="text-[11px] text-inkfaint">{docTypeLabel(d.type)}</p>
                      </div>
                    </div>
                  </td>
                  <td className="text-inkfaint">{formatTimestamp(d.uploaded_at)}</td>
                  <td><StatusBadge status={d.status} /></td>
                  <td>
                    <div className="flex items-center gap-1.5">
                      <ConfidenceGauge value={d.confidence_avg} size={24} stroke={3} />
                      <span className="font-mono-ui text-[12.5px] font-semibold">{formatPct(d.confidence_avg)}</span>
                    </div>
                  </td>
                  <td>
                    {d.verification === 'verified' ? (
                      <span className="badge bg-successsoft text-success">✓ Verified</span>
                    ) : d.verification === 'rejected' ? (
                      <span className="badge bg-criticalsoft text-critical">Rejected</span>
                    ) : (
                      <span className="badge bg-warningsoft text-warning">Pending</span>
                    )}
                  </td>
                  <td>
                    <button className="btn-ghost !py-1.5 !px-3 !text-[12px]" onClick={() => navigate(`/review?doc=${d.id}`)}>
                      Review
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
