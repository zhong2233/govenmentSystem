import type { ApiResult } from './types'
import { AUTH_STORAGE_KEY } from '../composables/useAuth'

/**
 * 开发环境默认用「相对路径」+ Vite proxy（见 vite.config.ts），请求发往当前页面源（如 :5173），
 * 由 Vite 转发到后端，避免 CORS 导致 Failed to fetch。
 * 生产可设置 VITE_API_BASE_URL 为完整后端地址或留空走同域反代。
 */
export function getApiBaseUrl(): string {
  const env = typeof import.meta !== 'undefined' ? import.meta.env?.VITE_API_BASE_URL : undefined
  if (typeof env === 'string' && env.trim() !== '') {
    return env.replace(/\/$/, '')
  }
  if (import.meta.env.DEV) {
    return ''
  }
  return 'http://localhost:8080'
}

function readStoredToken(): string | undefined {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(AUTH_STORAGE_KEY) : null
    if (!raw) return undefined
    const parsed = JSON.parse(raw) as { token?: string }
    return typeof parsed.token === 'string' ? parsed.token : undefined
  } catch {
    return undefined
  }
}

function authHeaders(extra?: Record<string, string>): HeadersInit {
  const h: Record<string, string> = { ...extra }
  const token = readStoredToken()
  if (token) {
    h.Authorization = `Bearer ${token}`
  }
  return h
}

/** 从 Spring Boot / ProblemDetail 等 JSON 错误体中提取可读说明 */
export function parseHttpErrorMessage(text: string): string {
  const trimmed = text.trim()
  if (!trimmed) return ''
  try {
    const j = JSON.parse(trimmed) as Record<string, unknown>
    if (typeof j.message === 'string' && j.message) return j.message
    if (typeof j.detail === 'string' && j.detail) return j.detail
    if (typeof j.error === 'string' && j.error) return j.error
    if (j.errors && typeof j.errors === 'object') {
      return JSON.stringify(j.errors).slice(0, 300)
    }
  } catch {
    /* 非 JSON */
  }
  return trimmed.slice(0, 500)
}

function isSuccessCode(code: number): boolean {
  return code === 0 || code === 200
}

/** 解析统一响应体 `{ code, message, data }` */
export function unwrapApiData<T>(res: ApiResult<T>): T {
  if (!isSuccessCode(res.code)) {
    throw new Error(res.message || `业务失败 (${res.code})`)
  }
  if (res.data === undefined) {
    throw new Error(res.message || '响应数据为空')
  }
  return res.data
}

/** 成功即可，不要求 `data` 字段（适用于部分 PUT 接口） */
export function unwrapApiVoid(res: ApiResult<unknown>): void {
  if (!isSuccessCode(res.code)) {
    throw new Error(res.message || `业务失败 (${res.code})`)
  }
}

/** HTTP 错误（含状态码，便于处理 401 等） */
export class HttpError extends Error {
  readonly status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'HttpError'
    this.status = status
  }
}

function throwIfNotOk(r: Response, text: string, jsonMsg?: string): never {
  const msg = jsonMsg || parseHttpErrorMessage(text)
  throw new HttpError(msg || `HTTP ${r.status}`, r.status)
}

/** GET 查询参数（值为 undefined/null/'' 时不拼接） */
export type QueryParams = Record<string, string | number | boolean | undefined | null>

export function withQuery(path: string, query?: QueryParams): string {
  if (!query) return path
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === '') continue
    sp.set(k, String(v))
  }
  const s = sp.toString()
  return s ? `${path}?${s}` : path
}

function withTimeout(timeoutMs: number): { signal: AbortSignal; cleanup: () => void } {
  const ac = new AbortController()
  const id = setTimeout(() => ac.abort(), Math.max(1, timeoutMs))
  return { signal: ac.signal, cleanup: () => clearTimeout(id) }
}

/** GET，自动携带 Bearer Token（若已登录）；`query` 为可选查询参数 */
export async function getJson<TData>(path: string, query?: QueryParams): Promise<ApiResult<TData>> {
  const basePath = path.startsWith('/') ? path : `/${path}`
  const url = `${getApiBaseUrl()}${withQuery(basePath, query)}`
  const { signal, cleanup } = withTimeout(15000)
  let r: Response
  let text = ''
  try {
    r = await fetch(url, {
      method: 'GET',
      headers: authHeaders(),
      signal,
    })
    text = await r.text()
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') {
      throw new Error('请求超时，请稍后重试')
    }
    throw e
  } finally {
    cleanup()
  }
  let json: ApiResult<TData>
  try {
    json = JSON.parse(text) as ApiResult<TData>
  } catch {
    if (!r.ok) {
      throwIfNotOk(r, text)
    }
    throw new Error(`服务器返回非 JSON：${text.slice(0, 200)}`)
  }
  if (!r.ok) {
    const msg =
      (typeof json.message === 'string' && json.message) || parseHttpErrorMessage(text)
    throwIfNotOk(r, text, msg)
  }
  return json
}

/**
 * GET，**不携带** Bearer（招聘市场等允许匿名浏览的接口）。
 */
export async function getJsonPublic<TData>(path: string, query?: QueryParams): Promise<ApiResult<TData>> {
  const basePath = path.startsWith('/') ? path : `/${path}`
  const url = `${getApiBaseUrl()}${withQuery(basePath, query)}`
  const { signal, cleanup } = withTimeout(15000)
  let r: Response
  let text = ''
  try {
    r = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    })
    text = await r.text()
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') {
      throw new Error('请求超时，请稍后重试')
    }
    throw e
  } finally {
    cleanup()
  }
  let json: ApiResult<TData>
  try {
    json = JSON.parse(text) as ApiResult<TData>
  } catch {
    if (!r.ok) {
      throwIfNotOk(r, text)
    }
    throw new Error(`服务器返回非 JSON：${text.slice(0, 200)}`)
  }
  if (!r.ok) {
    const msg =
      (typeof json.message === 'string' && json.message) || parseHttpErrorMessage(text)
    throwIfNotOk(r, text, msg)
  }
  return json
}

/**
 * GET 二进制（如 PDF）；成功返回 Blob 与 `Content-Disposition`。
 * 失败时若响应为 `application/json`（如 401/500 统一错误体），解析 `message` 后抛出 {@link HttpError}。
 */
export async function getBlobResult(
  path: string,
  query?: QueryParams,
): Promise<{ blob: Blob; contentDisposition: string | null }> {
  const basePath = path.startsWith('/') ? path : `/${path}`
  const url = `${getApiBaseUrl()}${withQuery(basePath, query)}`
  const { signal, cleanup } = withTimeout(15000)
  let r: Response
  try {
    r = await fetch(url, {
      method: 'GET',
      headers: authHeaders(),
      signal,
    })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') {
      throw new Error('请求超时，请稍后重试')
    }
    throw e
  } finally {
    cleanup()
  }
  if (!r.ok) {
    const text = await r.text()
    const ct = r.headers.get('Content-Type') || ''
    if (ct.includes('application/json')) {
      try {
        const j = JSON.parse(text) as { message?: string }
        const msg =
          (typeof j.message === 'string' && j.message) || parseHttpErrorMessage(text)
        throw new HttpError(msg || `HTTP ${r.status}`, r.status)
      } catch (e) {
        if (e instanceof HttpError) throw e
      }
    }
    throwIfNotOk(r, text)
  }
  const contentDisposition = r.headers.get('Content-Disposition')
  const blob = await r.blob()
  return { blob, contentDisposition }
}

/** GET，返回二进制（如 PDF）；错误处理同 {@link getBlobResult} */
export async function getBlob(path: string, query?: QueryParams): Promise<Blob> {
  const { blob } = await getBlobResult(path, query)
  return blob
}

export async function postJson<TBody extends object, TData>(
  path: string,
  body: TBody,
): Promise<ApiResult<TData>> {
  const url = `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`
  const { signal, cleanup } = withTimeout(15000)
  let r: Response
  let text = ''
  try {
    r = await fetch(url, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(body),
      signal,
    })
    text = await r.text()
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') {
      throw new Error('请求超时，请稍后重试')
    }
    throw e
  } finally {
    cleanup()
  }
  let json: ApiResult<TData>
  try {
    json = JSON.parse(text) as ApiResult<TData>
  } catch {
    if (!r.ok) {
      throwIfNotOk(r, text)
    }
    throw new Error(`服务器返回非 JSON：${text.slice(0, 200)}`)
  }
  if (!r.ok) {
    const msg =
      (typeof json.message === 'string' && json.message) || parseHttpErrorMessage(text)
    throwIfNotOk(r, text, msg)
  }
  return json
}

export async function putJson<TBody extends object, TData>(
  path: string,
  body: TBody,
): Promise<ApiResult<TData>> {
  const url = `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`
  const { signal, cleanup } = withTimeout(15000)
  let r: Response
  let text = ''
  try {
    r = await fetch(url, {
      method: 'PUT',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(body),
      signal,
    })
    text = await r.text()
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') {
      throw new Error('请求超时，请稍后重试')
    }
    throw e
  } finally {
    cleanup()
  }
  let json: ApiResult<TData>
  try {
    json = JSON.parse(text) as ApiResult<TData>
  } catch {
    if (!r.ok) {
      throwIfNotOk(r, text)
    }
    throw new Error(`服务器返回非 JSON：${text.slice(0, 200)}`)
  }
  if (!r.ok) {
    const msg =
      (typeof json.message === 'string' && json.message) || parseHttpErrorMessage(text)
    throwIfNotOk(r, text, msg)
  }
  return json
}

export async function postMultipart<TData>(
  path: string,
  form: FormData,
): Promise<ApiResult<TData>> {
  const url = `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`
  const { signal, cleanup } = withTimeout(15000)
  let r: Response
  let text = ''
  try {
    r = await fetch(url, {
      method: 'POST',
      headers: authHeaders(),
      body: form,
      signal,
    })
    text = await r.text()
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') {
      throw new Error('请求超时，请稍后重试')
    }
    throw e
  } finally {
    cleanup()
  }
  let json: ApiResult<TData>
  try {
    json = JSON.parse(text) as ApiResult<TData>
  } catch {
    if (!r.ok) {
      throwIfNotOk(r, text)
    }
    throw new Error(`服务器返回非 JSON：${text.slice(0, 200)}`)
  }
  if (!r.ok) {
    const msg =
      (typeof json.message === 'string' && json.message) || parseHttpErrorMessage(text)
    throwIfNotOk(r, text, msg)
  }
  return json
}
