import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createTimetableSlot, deleteTimetableSlot, getTimetable, updateTimetableSlot } from '../services/timetable'
import { listConflicts } from '../services/conflicts'
import { listTeachers } from '../services/teachers'
import { ErrorState, LoadingState } from '../components/StatusBadge'
import { useToast } from '../context/ToastContext'

const CLASS_OPTIONS = ['9-A', '9-B', '10-A', '10-B']
const PERIOD_OPTIONS = [1, 2, 3, 4, 5, 6, 7]

function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

function emptyForm(className) {
  return { day: todayIso(), class_name: className, period: 1, subject: '', teacher_id: '', room: '' }
}

function SlotModal({ open, initial, teachers, onClose, onSaved }) {
  const [form, setForm] = useState(emptyForm('9-A'))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const isEdit = Boolean(initial)

  useEffect(() => {
    if (open) {
      setForm(
        initial
          ? { day: initial.day, class_name: initial.class_name, period: initial.period, subject: initial.subject, teacher_id: initial.teacher_id, room: initial.room }
          : emptyForm('9-A')
      )
      setError(null)
    }
  }, [open, initial])

  if (!open) return null

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    if (!form.class_name.trim() || !form.subject.trim() || !form.teacher_id) {
      setError('Class, subject, and teacher are required.')
      return
    }
    setSaving(true)
    try {
      if (isEdit) {
        const teacher = teachers.find((t) => t.id === form.teacher_id)
        await updateTimetableSlot(initial.id, {
          teacher_id: form.teacher_id,
          teacher_name: teacher?.name,
          room: form.room,
        })
      } else {
        await createTimetableSlot({
          day: form.day,
          class_name: form.class_name,
          period: Number(form.period),
          subject: form.subject,
          teacher_id: form.teacher_id,
          room: form.room,
        })
      }
      onSaved()
    } catch (err) {
      setError(err.message || 'Could not save this timetable entry.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-[rgba(13,16,25,.5)] backdrop-blur-[2px] z-[60] flex items-center justify-center fade-in" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl shadow-pop w-[440px] p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-display font-semibold text-[15px]">{isEdit ? 'Edit Timetable Entry' : 'Add Timetable Entry'}</h3>
          <button type="button" onClick={onClose} className="text-inkfaint hover:text-ink">✕</button>
        </div>

        <div className="flex flex-col gap-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11.5px] font-medium text-inkfaint">Day</label>
              <input
                type="date"
                value={form.day}
                disabled={isEdit}
                onChange={(e) => setForm((f) => ({ ...f, day: e.target.value }))}
                className="w-full mt-1 border border-line rounded-lg px-3 py-2 text-[13.5px] disabled:bg-bg disabled:text-inkfaint"
              />
            </div>
            <div>
              <label className="text-[11.5px] font-medium text-inkfaint">Period</label>
              <select
                value={form.period}
                disabled={isEdit}
                onChange={(e) => setForm((f) => ({ ...f, period: e.target.value }))}
                className="w-full mt-1 border border-line rounded-lg px-3 py-2 text-[13.5px] bg-white disabled:bg-bg disabled:text-inkfaint"
              >
                {PERIOD_OPTIONS.map((p) => <option key={p} value={p}>Period {p}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="text-[11.5px] font-medium text-inkfaint">Class</label>
            <input
              value={form.class_name}
              disabled={isEdit}
              onChange={(e) => setForm((f) => ({ ...f, class_name: e.target.value }))}
              className="w-full mt-1 border border-line rounded-lg px-3 py-2 text-[13.5px] disabled:bg-bg disabled:text-inkfaint"
              placeholder="e.g. 9-A"
            />
          </div>

          <div>
            <label className="text-[11.5px] font-medium text-inkfaint">Subject</label>
            <input
              value={form.subject}
              disabled={isEdit}
              onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
              className="w-full mt-1 border border-line rounded-lg px-3 py-2 text-[13.5px] disabled:bg-bg disabled:text-inkfaint"
              placeholder="e.g. Mathematics"
            />
          </div>

          <div>
            <label className="text-[11.5px] font-medium text-inkfaint">Teacher</label>
            <select
              value={form.teacher_id}
              onChange={(e) => setForm((f) => ({ ...f, teacher_id: e.target.value }))}
              className="w-full mt-1 border border-line rounded-lg px-3 py-2 text-[13.5px] bg-white"
            >
              <option value="">Select a teacher…</option>
              {teachers.filter((t) => t.active ?? true).map((t) => (
                <option key={t.id} value={t.id}>{t.name} ({t.subject})</option>
              ))}
            </select>
            <p className="text-[11px] text-inkfaint mt-1">Only active teachers are shown.</p>
          </div>

          <div>
            <label className="text-[11.5px] font-medium text-inkfaint">Room</label>
            <input
              value={form.room}
              onChange={(e) => setForm((f) => ({ ...f, room: e.target.value }))}
              className="w-full mt-1 border border-line rounded-lg px-3 py-2 text-[13.5px]"
              placeholder="e.g. 204"
            />
          </div>

          {isEdit && (
            <p className="text-[11px] text-inkfaint">
              Day, period, class, and subject are fixed once created — delete and re-add to change those.
            </p>
          )}
        </div>

        {error && <p className="text-[12px] text-critical mt-3">{error}</p>}

        <div className="flex items-center gap-2 mt-5">
          <button type="button" className="btn-ghost flex-1" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary flex-1" disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Add Entry'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default function Timetable() {
  const [className, setClassName] = useState('9-A')
  const [slots, setSlots] = useState(null)
  const [conflicts, setConflicts] = useState([])
  const [teachers, setTeachers] = useState([])
  const [error, setError] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const navigate = useNavigate()
  const toast = useToast()

  function load() {
    setError(null)
    Promise.all([getTimetable(className), listConflicts(), listTeachers()])
      .then(([tt, cf, tc]) => {
        setSlots(tt)
        setConflicts(cf)
        setTeachers(tc)
      })
      .catch(setError)
  }

  useEffect(() => { load() }, [className]) // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <ErrorState message={error.message} onRetry={load} />
  if (!slots) return <LoadingState label="Loading timetable…" />

  function conflictForSlot(slotId) {
    return conflicts.find((c) => c.status === 'open' && (c.slot_ids || []).includes(slotId))
  }
  function wasResolvedForSlot(slotId) {
    return conflicts.find((c) => c.status === 'resolved' && (c.slot_ids || []).includes(slotId))
  }

  function openAdd() {
    setEditing(null)
    setModalOpen(true)
  }
  function openEdit(slot, e) {
    e.stopPropagation()
    setEditing(slot)
    setModalOpen(true)
  }
  function handleSaved() {
    setModalOpen(false)
    toast.push(editing ? 'Timetable entry updated' : 'Timetable entry added', 'success')
    load()
  }

  async function handleDelete(slot, e) {
    e.stopPropagation()
    if (!window.confirm(`Delete this ${slot.subject} entry for ${slot.class_name} Period ${slot.period}?`)) return
    setBusyId(slot.id)
    try {
      await deleteTimetableSlot(slot.id)
      toast.push('Timetable entry deleted', 'success')
      load()
    } catch (err) {
      toast.push(err.message || 'Could not delete this entry', 'error')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <label className="text-[12.5px] font-medium text-inksoft">Class</label>
          <select
            value={className}
            onChange={(e) => setClassName(e.target.value)}
            className="border border-line rounded-lg px-3 py-2 text-[13px] font-medium bg-surface focus-visible:ring-2 focus-visible:ring-primary"
          >
            {CLASS_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-4 text-[11.5px] text-inkfaint">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-criticalsoft border border-critical" />Conflict</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-successsoft border border-success" />Resolved</span>
          </div>
          <button className="btn-primary" onClick={openAdd}>+ Add Entry</button>
        </div>
      </div>

      <div className="card p-5">
        <p className="text-[11px] font-semibold text-inkfaint uppercase tracking-wide mb-3">Class {className}</p>
        {slots.length === 0 && (
          <p className="text-[13px] text-inkfaint py-6 text-center">No timetable entries for {className} yet.</p>
        )}
        {slots.map((s) => {
          const conflict = conflictForSlot(s.id)
          const resolved = !conflict && wasResolvedForSlot(s.id)
          const cellClass = conflict ? 'conflict pulse-dot' : resolved ? 'resolved' : ''
          return (
            <div key={s.id} className="flex items-stretch gap-3 mb-2.5">
              <div className="w-14 shrink-0 flex flex-col items-center justify-center">
                <span className="font-mono-ui text-[13px] font-semibold">P{s.period}</span>
              </div>
              <div
                className={`tt-cell ${cellClass} ${conflict ? 'clickable' : ''} flex-1 flex items-center justify-between`}
                onClick={() => conflict && navigate(`/recommendations?conflict=${conflict.id}`)}
              >
                <div>
                  <p className="text-[13px] font-semibold">{s.subject}</p>
                  <p className="text-[11.5px] text-inksoft mt-0.5">{s.teacher_name} · Room {s.room || '—'}</p>
                </div>
                <div className="flex items-center gap-2">
                  {conflict && <span className="badge bg-critical text-white">⚠ Unavailable</span>}
                  {resolved && <span className="badge bg-success text-white">✓ Resolved</span>}
                  <button
                    className="btn-ghost !py-1 !px-2 !text-[11px]"
                    onClick={(e) => openEdit(s, e)}
                  >
                    Edit
                  </button>
                  <button
                    className="btn-danger-ghost !py-1 !px-2 !text-[11px]"
                    disabled={busyId === s.id}
                    onClick={(e) => handleDelete(s, e)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <SlotModal
        open={modalOpen}
        initial={editing}
        teachers={teachers}
        onClose={() => setModalOpen(false)}
        onSaved={handleSaved}
      />
    </div>
  )
}
