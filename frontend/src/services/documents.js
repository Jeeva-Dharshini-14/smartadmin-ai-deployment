import { api } from './api'

export const listDocuments = (status) => api.get('/api/documents', { params: { status } }).then((r) => r.data)
export const getDocument = (id) => api.get(`/api/documents/${id}`).then((r) => r.data)

export const uploadDocument = (file, documentType, onProgress) => {
  const form = new FormData()
  form.append('file', file)
  form.append('document_type', documentType)
  return api
    .post('/api/documents/upload', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (evt) => onProgress?.(Math.round((evt.loaded * 100) / (evt.total || evt.loaded))),
    })
    .then((r) => r.data)
}

export const verifyDocument = (id, edits = []) =>
  api.post(`/api/documents/${id}/verify`, { edits }).then((r) => r.data)

export const rejectDocument = (id, reason) =>
  api.post(`/api/documents/${id}/reject`, { reason }).then((r) => r.data)
