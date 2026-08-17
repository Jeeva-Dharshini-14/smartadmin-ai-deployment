import { api } from './api'

export const getTimetable = (className, day) =>
  api.get('/api/timetable', { params: { class_name: className, day } }).then((r) => r.data)

export const createTimetableSlot = (data) => api.post('/api/timetable', data).then((r) => r.data)

export const updateTimetableSlot = (slotId, patch) =>
  api.put(`/api/timetable/${slotId}`, patch).then((r) => r.data)

export const deleteTimetableSlot = (slotId) => api.delete(`/api/timetable/${slotId}`).then((r) => r.data)
