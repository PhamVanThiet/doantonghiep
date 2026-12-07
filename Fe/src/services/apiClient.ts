const API_URL = import.meta.env.VITE_API_URL ?? '/api'
const ACCESS_TOKEN_STORAGE_KEY = 'taskflow_access_token'
const REFRESH_TOKEN_STORAGE_KEY = 'taskflow_refresh_token'
const AUTH_SYNC_STORAGE_KEY = 'taskflow_auth_sync'

export interface ApiError { code?: number; message: string }
export interface ApiResponse<T> {
  code: number
  message: string
  data: T
  timestamp: string
  path?: string | null
}

export class ApiRequestError extends Error {
  status: number
  code?: number
  body: unknown

  constructor(message: string, status: number, body: unknown, code?: number) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
    this.code = code
    this.body = body
  }
}

function removeLegacyCookie(name: string) {
  document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 UTC;path=/;`
}

const memoryTokenFallback: { access: string | null; refresh: string | null } = {
  access: null,
  refresh: null,
}

function readSessionToken(key: string, fallbackKey: 'access' | 'refresh') {
  try {
    return sessionStorage.getItem(key)
  } catch {
    return memoryTokenFallback[fallbackKey]
  }
}

function writeSessionToken(key: string, value: string, fallbackKey: 'access' | 'refresh') {
  memoryTokenFallback[fallbackKey] = value
  try {
    sessionStorage.setItem(key, value)
  } catch {
    // Fallback to in-memory token store if sessionStorage is unavailable.
  }
}

function clearSessionToken(key: string, fallbackKey: 'access' | 'refresh') {
  memoryTokenFallback[fallbackKey] = null
  try {
    sessionStorage.removeItem(key)
  } catch {
    // Ignore storage errors.
  }
}

function getTokenSubject(token: string | null): string | null {
  if (!token) return null
  try {
    const parts = token.split('.')
    if (parts.length < 2) return null
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
    const payload = JSON.parse(atob(padded)) as { sub?: unknown; userId?: unknown }
    if (typeof payload.userId === 'string' && payload.userId) return payload.userId
    if (typeof payload.sub === 'string' && payload.sub) return payload.sub
    return null
  } catch {
    return null
  }
}

const tokenStore = {
  access: () => readSessionToken(ACCESS_TOKEN_STORAGE_KEY, 'access'),
  refresh: () => readSessionToken(REFRESH_TOKEN_STORAGE_KEY, 'refresh'),
  save: (accessToken: string, refreshToken: string) => {
    writeSessionToken(ACCESS_TOKEN_STORAGE_KEY, accessToken, 'access')
    writeSessionToken(REFRESH_TOKEN_STORAGE_KEY, refreshToken, 'refresh')
    removeLegacyCookie(ACCESS_TOKEN_STORAGE_KEY)
    removeLegacyCookie(REFRESH_TOKEN_STORAGE_KEY)
  },
  clear: () => {
    clearSessionToken(ACCESS_TOKEN_STORAGE_KEY, 'access')
    clearSessionToken(REFRESH_TOKEN_STORAGE_KEY, 'refresh')
    removeLegacyCookie(ACCESS_TOKEN_STORAGE_KEY)
    removeLegacyCookie(REFRESH_TOKEN_STORAGE_KEY)
  },
}

type AnyRecord = Record<string, unknown>

let refreshPromise: Promise<void> | null = null

function isRecord(value: unknown): value is AnyRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function getString(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : ''
}

function defaultErrorMessage(status: number) {
  if (status === 400) return 'Dữ liệu gửi lên chưa hợp lệ'
  if (status === 401) return 'Phiên đăng nhập đã hết hạn'
  if (status === 403) return 'Bạn không có quyền thực hiện thao tác này'
  if (status === 404) return 'Không tìm thấy dữ liệu'
  if (status === 409) return 'Dữ liệu đang xung đột, vui lòng tải lại và thử lại'
  if (status === 413) return 'Tệp tin vượt quá dung lượng cho phép'
  if (status === 429) return 'Bạn thao tác quá nhanh, vui lòng thử lại sau'
  if (status >= 500) return 'Máy chủ đang gặp lỗi, vui lòng thử lại sau'
  return 'Không thể kết nối đến máy chủ'
}

function extractError(body: unknown, response: Response) {
  if (!isRecord(body)) return { message: defaultErrorMessage(response.status), code: undefined }

  const responseCode = typeof body.code === 'number' ? body.code : undefined
  const responseMessage = getString(body.message)
  const data = body.data

  if (isRecord(data) && Array.isArray(data.errors)) {
    const validationMessages = data.errors
      .filter(isRecord)
      .map((item) => {
        const field = getString(item.field)
        const message = getString(item.message)
        return message ? `${field ? `${field}: ` : ''}${message}` : ''
      })
      .filter(Boolean)

    if (validationMessages.length) {
      return { message: validationMessages.join('\n'), code: responseCode }
    }
  }

  if (responseMessage) return { message: responseMessage, code: responseCode }

  // Hỗ trợ response cũ trong thời gian chuyển đổi giữa các môi trường.
  const error = body.error
  if (isRecord(error)) {
    const message = getString(error.message) || getString(error.detail) || getString(error.error)
    const code = typeof error.code === 'number' ? error.code : undefined
    if (message) return { message, code }
  }

  if (typeof error === 'string' && error.trim()) return { message: error.trim(), code: undefined }

  if (isRecord(data)) {
    const message = getString(data.message) || getString(data.errorMessage)
    if (message) return { message, code: undefined }
  }

  const message =
    getString(body.detail) ||
    getString(body.title) ||
    defaultErrorMessage(response.status)

  return { message, code: responseCode }
}

function shouldAttachJsonContentType(body: BodyInit | null | undefined) {
  return Boolean(body) && !(body instanceof FormData) && !(body instanceof Blob) && !(body instanceof URLSearchParams)
}

async function parse<T>(response: Response): Promise<ApiResponse<T>> {
  if (response.status === 204) {
    return {
      code: 1000,
      message: 'Thành công',
      data: undefined as T,
      timestamp: new Date().toISOString(),
      path: null,
    }
  }
  const body = await response.json().catch(() => null) as ApiResponse<T> | null
  if (!response.ok || body?.code !== 1000) {
    const { message, code } = extractError(body, response)
    throw new ApiRequestError(message, response.status, body, code)
  }
  return body
}

async function refreshAccessToken() {
  const refreshToken = tokenStore.refresh()
  if (!refreshToken) throw new Error('Phiên đăng nhập đã hết hạn')
  const response = await fetch(`${API_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })
  const result = await parse<{ accessToken: string; refreshToken: string }>(response)
  tokenStore.save(result.data.accessToken, result.data.refreshToken)
}

async function ensureFreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = refreshAccessToken().finally(() => {
      refreshPromise = null
    })
  }
  return refreshPromise
}

export function broadcastAuthExpired(
  reason: 'expired' | 'logout' | 'logout-all' = 'expired',
  subject: string | null = getTokenSubject(tokenStore.access()),
) {
  window.dispatchEvent(new CustomEvent('auth:expired', { detail: { reason } }))
  if (reason !== 'logout-all' || !subject) {
    return
  }
  try {
    localStorage.setItem(AUTH_SYNC_STORAGE_KEY, JSON.stringify({ reason, subject, at: Date.now() }))
    localStorage.removeItem(AUTH_SYNC_STORAGE_KEY)
  } catch {
    // Ignore storage issues; the current tab still receives auth:expired.
  }
}

export function shouldSyncAuthLogout(event: StorageEvent) {
  if (event.key !== AUTH_SYNC_STORAGE_KEY || !event.newValue) return false
  try {
    const payload = JSON.parse(event.newValue) as { reason?: unknown; subject?: unknown }
    if (payload.reason !== 'logout-all' || typeof payload.subject !== 'string' || !payload.subject) {
      return false
    }
    const currentSubject = getTokenSubject(tokenStore.access())
    return Boolean(currentSubject && currentSubject === payload.subject)
  } catch {
    return false
  }
}

export function getCurrentTokenSubject() {
  return getTokenSubject(tokenStore.access())
}

export async function apiFetch(path: string, options: RequestInit = {}, retry = true): Promise<Response> {
  const headers = new Headers(options.headers)
  if (shouldAttachJsonContentType(options.body) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')

  const accessToken = tokenStore.access()
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)

  const response = await fetch(`${API_URL}${path}`, { ...options, headers })
  if (response.status === 401 && retry && tokenStore.refresh() && path !== '/auth/refresh') {
    try {
      await ensureFreshAccessToken()
      return apiFetch(path, options, false)
    } catch {
      tokenStore.clear()
      broadcastAuthExpired('expired')
      throw new ApiRequestError('Phiên đăng nhập đã hết hạn', 401, null)
    }
  }

  if (response.status === 401 && path !== '/auth/login' && path !== '/auth/refresh') {
    tokenStore.clear()
    broadcastAuthExpired('expired')
  }

  return response
}

export async function apiRequest<T>(path: string, options: RequestInit = {}, retry = true): Promise<T> {
  const response = await apiFetch(path, options, retry)
  return (await parse<T>(response)).data
}

export async function downloadFile(path: string, defaultFileName: string, errorMessage = 'Không thể xuất file') {
  const response = await apiFetch(path, { method: 'GET' })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    const { message } = extractError(body, response)
    throw new Error(message || errorMessage)
  }
  const blob = await response.blob()
  let filename = defaultFileName
  const disposition = response.headers.get('Content-Disposition')
  if (disposition) {
    const filenameRegex = /filename\*?=(?:UTF-8'')?((['"]).*?\2|[^;\n]*)/i
    const matches = filenameRegex.exec(disposition)
    if (matches != null && matches[1]) { 
      filename = decodeURIComponent(matches[1].replace(/['"]/g, ''))
    }
  }

  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.URL.revokeObjectURL(url)
}

export function downloadPdfFile(path: string, defaultFileName: string) {
  return downloadFile(path, defaultFileName, 'Không thể xuất file PDF')
}

export function downloadExcelFile(path: string, defaultFileName: string) {
  return downloadFile(path, defaultFileName, 'Không thể xuất file Excel')
}

export { tokenStore }
