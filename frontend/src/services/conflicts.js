import { api } from './api'

export const listConflicts = (status) => api.get('/api/conflicts', { params: { status } }).then((r) => r.data)
export const getConflict = (id) => api.get(`/api/conflicts/${id}`).then((r) => r.data)
export const detectConflicts = () => api.post('/api/conflicts/detect').then((r) => r.data)
export const getRecommendations = (conflictId) =>
  api.get(`/api/conflicts/${conflictId}/recommendations`).then((r) => r.data)

export const simulateRecommendation = (recommendationId, candidateName) =>
  api
    .post(`/api/recommendations/${recommendationId}/simulate`, { candidate_name: candidateName || null })
    .then((r) => r.data)

export const approveRecommendation = (recommendationId, candidateName) =>
  api
    .post(`/api/recommendations/${recommendationId}/approve`, { candidate_name: candidateName || null })
    .then((r) => r.data)
