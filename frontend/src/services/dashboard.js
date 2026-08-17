import { api } from './api'

export const getDashboardSummary = () => api.get('/api/dashboard/summary').then((r) => r.data)
export const getDashboardBriefing = () => api.get('/api/dashboard/briefing').then((r) => r.data)
