import { api } from './api'

export const listActivity = (limit = 50) => api.get('/api/activity', { params: { limit } }).then((r) => r.data)
