import { api } from './api'

export const askCopilot = (message) => api.post('/api/copilot/query', { message }).then((r) => r.data)
