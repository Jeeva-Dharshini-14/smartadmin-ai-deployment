import axios from 'axios'

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'

export const api = axios.create({ baseURL })

// Without this, every failed request surfaces as Axios's generic
// "Request failed with status code 401/404/..." — which is exactly the
// unhelpful message users see regardless of what actually went wrong
// (auth mismatch, validation error, OCR failure, etc). FastAPI's
// HTTPException bodies carry the real explanation in `detail` (a string
// for simple errors, or a structured object for richer ones like
// OCRProcessingError) — this interceptor promotes that onto `err.message`
// so every `<ErrorState message={error.message} />` in the app shows the
// actual reason instead of a generic HTTP status line.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const detail = err?.response?.data?.detail
    if (detail) {
      err.message = typeof detail === 'string' ? detail : detail.message || JSON.stringify(detail)
    }
    return Promise.reject(err)
  }
)

// The interceptor is registered from AuthContext-aware call sites via
// `attachAuthInterceptor` so every request automatically carries the
// current Firebase ID token (or the dev token in local-auth mode).
export function attachAuthInterceptor(getToken) {
  api.interceptors.request.use(async (config) => {
    try {
      const token = await getToken()
      if (token) config.headers.Authorization = `Bearer ${token}`
    } catch {
      /* no-op — request proceeds unauthenticated, backend dev-mode allows it */
    }
    return config
  })
}
