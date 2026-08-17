import { useEffect, useMemo, useState } from 'react'
import { createTeacher, deleteTeacher, listTeachers, updateTeacher } from '../services/teachers'
import { ErrorState, LoadingState } from '../components/StatusBadge'
import { useToast } from '../context/ToastContext'

const EMPTY_FORM = { name: '', subject: '', status: 'available', workload: 0, active: true }

function TeacherModal({ open, initial, onClose, onSaved }) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const isEdit = Boolean(initial)

  useEffect(() => {
    if (open) {
      setForm(initial ? { ...initial } : EMPTY_FORM)
      setError(null)
    }
  }, [open, initial])

  if (!open) return null

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    if (!form.name.trim() || !form.subject.trim()) {
      setError('Name and subject are required.')
      return
    }
    setSaving(true)
    try {
      if (isEdit) {
        await updateTeacher(initial.id, {
          name: form.name,
          subject: form.subject,
          status: form.status,
          workload: Number(form.workload) || 0,
          active: form.active,
        })
      } else {
        await createTeacher({
          name: form.name,
          subject: form.subject,
          status: form.status,
          workload: Number(form.workload) || 0,
          active: form.active,
        })
      }
      onSaved()
    } catch (err) {
      setError(err.message || 'Could not save this teacher.')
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
          <h3 className="font-display font-semibold text-[15px]">{isEdit ? 'Edit Teacher' : 'Add Teacher'}</h3>
          <button type="button" onClick={onClose} className="text-inkfaint hover:text-ink">✕</button>
        </div>

        <div className="flex flex-col gap-3.5">
          <div>
            <label className="text-[11.5px] font-medium text-inkfaint">Name</label>
            <input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full mt-1 border border-line rounded-lg px-3 py-2 text-[13.5px] focus-visible:ring-2 focus-visible:ring-primary"
              autoFocus
            />
          </div>
          <div>
            <label className="text-[11.5px] font-medium text-inkfaint">Subject</label>
            <input
              value={form.subject}
              onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
              className="w-full mt-1 border border-line rounded-lg px-3 py-2 text-[13.5px] focus-visible:ring-2 focus-visible:ring-primary"
              placeholder="e.g. Mathematics"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11.5px] font-medium text-inkfaint">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                className="w-full mt-1 border border-line rounded-lg px-3 py-2 text-[13.5px] bg-white"
              >
                <option value="available">Available</option>
                <option value="on_leave">On Leave</option>
              </select>
            </div>
            <div>
              <label className="text-[11.5px] font-medium text-inkfaint">Weekly Workload</label>
              <input
                type="number"
                min="0"
                value={form.workload}
                onChange={(e) => setForm((f) => ({ ...f, workload: e.target.value }))}
                className="w-full mt-1 border border-line rounded-lg px-3 py-2 text-[13.5px] focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-[13px]">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
              className="w-4 h-4 accent-primary"
            />
            Active (deactivated teachers are never suggested as substitutes)
          </label>
        </div>

        {error && <p className="text-[12px] text-critical mt-3">{error}</p>}

        <div className="flex items-center gap-2 mt-5">
          <button type="button" className="btn-ghost flex-1" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary flex-1" disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Add Teacher'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default function Teachers() {
  const [teachers, setTeachers] = useState(null)
  const [error, setError] = useState(null)
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const toast = useToast()

  function load() {
    setError(null)
    listTeachers().then(setTeachers).catch(setError)
  }

  useEffect(() => { load() }, [])

  const filtered = useMemo(() => {
    if (!teachers) return []
    const q = search.trim().toLowerCase()
    if (!q) return teachers
    return teachers.filter((t) => t.name.toLowerCase().includes(q) || t.subject.toLowerCase().includes(q))
  }, [teachers, search])

  function openAdd() {
    setEditing(null)
    setModalOpen(true)
  }
  function openEdit(teacher) {
    setEditing(teacher)
    setModalOpen(true)
  }
  function handleSaved() {
    setModalOpen(false)
    toast.push(editing ? 'Teacher updated' : 'Teacher added', 'success')
    load()
  }

  async function toggleActive(teacher) {
    setBusyId(teacher.id)
    try {
      await updateTeacher(teacher.id, { active: !teacher.active })
      toast.push(`${teacher.name} ${teacher.active ? 'deactivated' : 'activated'}`, 'success')
      load()
    } catch (err) {
      toast.push(err.message || 'Could not update teacher', 'error')
    } finally {
      setBusyId(null)
    }
  }

  async function handleDelete(teacher) {
    if (!window.confirm(`Delete ${teacher.name}? This cannot be undone.`)) return
    setBusyId(teacher.id)
    try {
      await deleteTeacher(teacher.id)
      toast.push(`${teacher.name} deleted`, 'success')
      load()
    } catch (err) {
      toast.push(err.message || 'Could not delete teacher', 'error')
    } finally {
      setBusyId(null)
    }
  }

  if (error) return <ErrorState message={error.message} onRetry={load} />
  if (!teachers) return <LoadingState label="Loading teachers…" />

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or subject…"
          className="border border-line rounded-lg px-3 py-2 text-[13px] w-[280px] focus-visible:ring-2 focus-visible:ring-primary"
        />
        <button className="btn-primary" onClick={openAdd}>+ Add Teacher</button>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Subject</th>
              <th>Status</th>
              <th>Workload</th>
              <th>Active</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((t) => (
              <tr key={t.id}>
                <td className="font-medium">{t.name}</td>
                <td className="text-inksoft">{t.subject}</td>
                <td>
                  <span className={`badge ${t.status === 'on_leave' ? 'bg-criticalsoft text-critical' : 'bg-successsoft text-success'}`}>
                    {t.status === 'on_leave' ? 'On Leave' : 'Available'}
                  </span>
                </td>
                <td className="font-mono-ui text-[12.5px]">{t.workload}</td>
                <td>
                  <span className={`badge ${t.active ?? true ? 'bg-successsoft text-success' : 'bg-bg text-inkfaint'}`}>
                    {(t.active ?? true) ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td>
                  <div className="flex items-center gap-1.5 justify-end">
                    <button className="btn-ghost !py-1.5 !px-2.5 !text-[11.5px]" onClick={() => openEdit(t)}>Edit</button>
                    <button
                      className="btn-ghost !py-1.5 !px-2.5 !text-[11.5px]"
                      disabled={busyId === t.id}
                      onClick={() => toggleActive(t)}
                    >
                      {(t.active ?? true) ? 'Deactivate' : 'Activate'}
                    </button>
                    <button
                      className="btn-danger-ghost !py-1.5 !px-2.5 !text-[11.5px]"
                      disabled={busyId === t.id}
                      onClick={() => handleDelete(t)}
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="text-center text-inkfaint py-8">
                  {search ? 'No teachers match your search.' : 'No teachers yet — add your first one.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <TeacherModal open={modalOpen} initial={editing} onClose={() => setModalOpen(false)} onSaved={handleSaved} />
    </div>
  )
}
