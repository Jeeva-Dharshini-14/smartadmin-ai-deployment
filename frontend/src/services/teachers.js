import { api } from './api'

export const listTeachers = () => api.get('/api/teachers').then((r) => r.data)
export const getTeacher = (id) => api.get(`/api/teachers/${id}`).then((r) => r.data)
export const createTeacher = (data) => api.post('/api/teachers', data).then((r) => r.data)
export const updateTeacher = (id, patch) => api.put(`/api/teachers/${id}`, patch).then((r) => r.data)
export const deleteTeacher = (id) => api.delete(`/api/teachers/${id}`).then((r) => r.data)
