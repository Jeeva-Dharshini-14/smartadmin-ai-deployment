import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { uploadDocument } from '../services/documents'
import { docTypeLabel } from '../utils/format'
import { useToast } from '../context/ToastContext'

const DOC_TYPES = ['leave', 'admission', 'fee_receipt', 'transfer_certificate']

const STAGE_LABELS = ['Upload', 'OCR', 'AI Extraction', 'Confidence Check']

export default function UploadModal({ open, onClose, onUploaded }) {
  const [file, setFile] = useState(null)
  const [documentType, setDocumentType] = useState('leave')
  const [stage, setStage] = useState(0) // 0 = select, 1-4 = processing stages, 5 = done
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState(null)
  const inputRef = useRef(null)
  const navigate = useNavigate()
  const toast = useToast()

  if (!open) return null

  function reset() {
    setFile(null)
    setStage(0)
    setProgress(0)
    setError(null)
  }

  function handleClose() {
    reset()
    onClose()
  }

  async function handleUpload() {
    if (!file) return
    setStage(1)
    setError(null)
    try {
      // Stage 1: uploading (real network request, tracked via onUploadProgress)
      const doc = await uploadDocument(file, documentType, (pct) => {
        setProgress(pct)
        if (pct >= 100) setStage(2) // upload finished, server now runs OCR + extraction
      })
      // The backend has already run OCR -> LLM extraction -> confidence
      // scoring synchronously by the time the request resolves; we just
      // animate through the remaining stage labels briefly so the pipeline
      // stays legible, then land on the real result.
      setStage(3)
      await new Promise((r) => setTimeout(r, 350))
      setStage(4)
      await new Promise((r) => setTimeout(r, 350))

      toast.push(`Document processed — ${doc.fields.length} field(s) extracted`, 'success')
      onUploaded?.(doc)
      handleClose()
      navigate(`/review?doc=${doc.id}`)
    } catch (err) {
      setError(err?.response?.data?.detail || 'Upload failed. Check that the backend is running.')
      setStage(0)
    }
  }

  return (
    <div className="fixed inset-0 bg-[rgba(13,16,25,.5)] backdrop-blur-[2px] z-[60] flex items-center justify-center fade-in" onClick={handleClose}>
      <div className="bg-white rounded-2xl shadow-pop w-[480px] p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-display font-semibold text-[15px]">Upload Document</h3>
          <button onClick={handleClose} className="text-inkfaint hover:text-ink">✕</button>
        </div>

        {stage === 0 && (
          <>
            <div className="mb-3">
              <label className="text-[11.5px] font-medium text-inkfaint">Document Type</label>
              <select
                value={documentType}
                onChange={(e) => setDocumentType(e.target.value)}
                className="w-full mt-1 border border-line rounded-lg px-3 py-2 text-[13.5px]"
              >
                {DOC_TYPES.map((t) => (
                  <option key={t} value={t}>{docTypeLabel(t)}</option>
                ))}
              </select>
            </div>

            <div
              className="border-2 border-dashed border-line rounded-xl p-8 flex flex-col items-center text-center mb-2 cursor-pointer hover:border-primary/50"
              onClick={() => inputRef.current?.click()}
            >
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#2954E3" strokeWidth="1.8" className="mb-3">
                <path d="M7 3h7l5 5v13H7V3z" />
                <path d="M14 3v5h5" />
              </svg>
              {file ? (
                <>
                  <p className="text-[13.5px] font-medium">{file.name}</p>
                  <p className="text-[11.5px] text-inkfaint mt-0.5">{Math.round(file.size / 1024)} KB — click to change</p>
                </>
              ) : (
                <>
                  <p className="text-[13.5px] font-medium">Click to choose a file</p>
                  <p className="text-[11.5px] text-inkfaint mt-0.5">PDF, JPG, or PNG</p>
                </>
              )}
              <input
                ref={inputRef}
                type="file"
                className="hidden"
                accept=".pdf,.jpg,.jpeg,.png,.txt"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </div>

            {error && <p className="text-[12px] text-critical mb-2">{error}</p>}

            <button className="btn-primary w-full mt-3" disabled={!file} onClick={handleUpload}>
              Upload &amp; Process
            </button>
          </>
        )}

        {stage > 0 && (
          <>
            <div className="mb-5 px-1 flex items-center">
              {STAGE_LABELS.map((label, i) => (
                <div key={label} className={`flex items-center ${i < 3 ? 'flex-1' : ''}`}>
                  <div className="flex flex-col items-center gap-1.5">
                    <div
                      className={`w-[26px] h-[26px] rounded-full flex items-center justify-center text-[11px] font-bold font-mono-ui ${
                        stage > i + 1 ? 'bg-success text-white' : stage === i + 1 ? 'bg-primary text-white' : 'bg-bg text-inkfaint'
                      }`}
                    >
                      {stage > i + 1 ? '✓' : i + 1}
                    </div>
                    <span className={`text-[10.5px] whitespace-nowrap ${stage >= i + 1 ? 'text-ink' : 'text-inkfaint'}`}>{label}</span>
                  </div>
                  {i < 3 && <div className={`flex-1 h-[2px] mx-1 mb-4 ${stage > i + 1 ? 'bg-success' : 'bg-linesoft'}`} />}
                </div>
              ))}
            </div>
            <div className="rounded-xl bg-bg p-5 flex items-center gap-3 min-h-[92px]">
              {stage < 4 ? (
                <>
                  <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                  <div>
                    <p className="text-[13px] font-medium">
                      {stage === 1 ? `Uploading document… ${progress}%` : stage === 2 ? 'Running OCR on scanned text…' : 'Extracting fields with AI model…'}
                    </p>
                    <p className="text-[11.5px] text-inkfaint mt-0.5">Talking to the FastAPI backend</p>
                  </div>
                </>
              ) : (
                <>
                  <div className="w-8 h-8 rounded-full bg-success flex items-center justify-center text-white">✓</div>
                  <div>
                    <p className="text-[13px] font-medium">Extraction complete</p>
                    <p className="text-[11.5px] text-inkfaint mt-0.5">Opening Review Queue…</p>
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
