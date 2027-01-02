import { QueryClient, useInfiniteQuery, useQuery, type Query } from '@tanstack/react-query'
import axios, { AxiosError, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios'
import { useSession } from '../stores/session'
import { presence } from './activity'
import type { Me, Slice } from './types'

export class ApiError extends Error {
  readonly code: string
  readonly details: Record<string, unknown>
  constructor(code: string, details: Record<string, unknown> = {}) {
    super(code)
    this.code = code
    this.details = details
  }
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 15_000, gcTime: 60_000, retry: (count, error) => count < 2 && error instanceof ApiError && error.code === 'NETWORK' },
    // A change is never repeated automatically. See useMoneyAction for operations with an unknown outcome.
    mutations: { retry: false },
  },
})

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'
const http = axios.create({ baseURL: API_BASE_URL, timeout: 20_000, withCredentials: true })

http.interceptors.request.use((config) => {
  // Only requests made while a person is there keep the session open.
  for (const [name, value] of Object.entries(presence())) config.headers.set(name, value)
  const token = useSession.getState().me?.csrfToken
  if (token && config.method !== 'get') config.headers.set('x-csrf-token', token)
  return config
})

/** Opens the password dialog. Set by <StepUp/>; resolves to false when the person gives up. */
export const stepUp: { ask: () => Promise<boolean> } = { ask: () => Promise.resolve(false) }

// Remembers that somebody signed in on this device, never who. Without it a first visit goes straight
// to the sign-in page instead of asking the server for a session that cannot exist.
const HINT = 'vision.session'
const mayHaveSession = () => {
  try {
    return localStorage.getItem(HINT) !== null
  } catch {
    return true
  }
}
const setHint = (on: boolean) => {
  try {
    if (on) localStorage.setItem(HINT, '1')
    else localStorage.removeItem(HINT)
  } catch {
    // Storage is blocked: the server is simply asked each time.
  }
}

/** One tab at a time, so two tabs never renew the same session together. */
const oneTab = <T,>(work: () => Promise<T>): Promise<T> => (navigator.locks ? navigator.locks.request('vision-refresh', work) as Promise<T> : work())

let refreshing: Promise<boolean> | null = null
/** Renews the session. Whoever asks while it is running gets the same answer. */
export function refreshSession() {
  refreshing ??= oneTab(() => axios.post<Me>(`${API_BASE_URL}/auth/refresh`, undefined, { withCredentials: true, timeout: 25_000, headers: presence() }))
    .then(({ data }) => {
      // A misplaced page instead of an answer (wrong proxy) must not pass for a session.
      if (!data?.user?.id) throw new Error('Unexpected answer')
      const previous = useSession.getState().me
      if (previous && previous.user.id !== data.user.id) clearPrivateData()
      setHint(true)
      useSession.setState({ me: data, status: 'signed-in', expired: false })
      return true
    })
    .catch((error: unknown) => {
      // Only a 401 from the server ends a session. No answer, 408, 429 or 5xx means "ask again later".
      // Any other refusal (403 ORIGIN after a wrong server setting, 404 from a missing proxy) will not
      // change by asking again: the sign-in page opens and shows the reason, and the session hint stays.
      const status = error instanceof AxiosError ? error.response?.status : undefined
      const idle = error instanceof AxiosError && Boolean((error.response?.data as { error?: { details?: { idle?: boolean } } } | undefined)?.error?.details?.idle)
      if (status === 401) closeSession(false, true, idle)
      else if (!useSession.getState().me) useSession.setState({ status: status && status < 500 && status !== 408 && status !== 429 ? 'signed-out' : 'unavailable' })
      return false
    })
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

/** Runs once when the app opens. */
export function startSession() {
  if (useSession.getState().status === 'signed-in') return
  if (!mayHaveSession()) return useSession.setState({ status: 'signed-out' })
  void refreshSession()
}

type Retried = InternalAxiosRequestConfig & { refreshed?: boolean; confirmed?: boolean }
http.interceptors.response.use(undefined, async (error: AxiosError<{ error?: { code?: string; details?: Record<string, unknown> } }>) => {
  if (axios.isCancel(error)) throw error
  const config = error.config as Retried | undefined
  const code = error.response?.data?.error?.code
  if (config && error.response?.status === 401 && code === 'UNAUTHENTICATED' && !config.refreshed) {
    config.refreshed = true
    if (await refreshSession()) return http(config)
  }
  if (config && code === 'STEP_UP_REQUIRED' && !config.confirmed) {
    config.confirmed = true
    if (await stepUp.ask()) return http(config)
    throw new ApiError('CANCELLED')
  }
  // A gateway error or a pause of the database: the outcome is unknown, as with a lost answer.
  if (!error.response || error.response.status >= 502) throw new ApiError('NETWORK')
  throw new ApiError(code ?? 'INTERNAL_ERROR', error.response.data.error?.details)
})

export const get = async <T,>(url: string, config?: AxiosRequestConfig) => (await http.get<T>(url, config)).data
export const send = async <T,>(method: 'post' | 'put' | 'patch' | 'delete', url: string, data?: unknown, key?: string) =>
  (await http.request<T>({ method, url, data, headers: key ? { 'idempotency-key': key } : {} })).data

/** Every cache entry belongs to one account, so an answer can never show under another one. */
export function useApi<T>(url: string | null, params?: Record<string, unknown>) {
  const userId = useSession((s) => s.me?.user.id)
  return useQuery<T>({
    queryKey: [userId, url, params ?? {}],
    queryFn: ({ signal }) => get<T>(url!, { params, signal }),
    enabled: Boolean(userId && url),
  })
}

/** A history read page by page, from the last line seen. */
export function useHistory<T>(url: string | null, params: Record<string, unknown> = {}) {
  const userId = useSession((s) => s.me?.user.id)
  const query = useInfiniteQuery({
    queryKey: [userId, url, { ...params, history: true }],
    queryFn: ({ signal, pageParam }) => get<Slice<T>>(url!, { params: { ...params, ...(pageParam ? { cursor: pageParam } : {}) }, signal }),
    initialPageParam: '',
    getNextPageParam: (page) => page.next,
    enabled: Boolean(userId && url),
  })
  return { ...query, data: query.data?.pages.flatMap((p) => p.items) }
}

// Nothing in these answers changes when money moves.
const UNRELATED = ['/auth/sessions', '/partner/card', '/admin/policy', '/admin/settings']
/** After a confirmed change: what is on screen is read again, the rest only when it is opened. */
export const refreshMoney = () =>
  queryClient.invalidateQueries({ predicate: (q: Query) => !UNRELATED.includes(String(q.queryKey[1])) && q.queryKey[1] !== 'quote' })

export async function download(url: string, name: string, params?: Record<string, unknown>) {
  const { data } = await http.get<Blob>(url, { params, responseType: 'blob' }).catch((error: unknown) => {
    throw error instanceof ApiError ? error : new ApiError('NETWORK')
  })
  const href = URL.createObjectURL(data)
  const a = Object.assign(document.createElement('a'), { href, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(href), 10_000)
}

// ───────────── Opening and closing a session

const channel = 'BroadcastChannel' in window ? new BroadcastChannel('vision') : null
channel?.addEventListener('message', (e: MessageEvent) => closeSession(false, false, e.data === 'idle'))

function clearPrivateData() {
  void queryClient.cancelQueries()
  queryClient.clear()
}
export function openSession(me: Me) {
  clearPrivateData()
  setHint(true)
  useSession.setState({ me, status: 'signed-in', expired: false, idle: false })
}
/** Removes everything private from memory, here and in the other tabs. */
export function closeSession(broadcast = true, expired = false, idle = false) {
  clearPrivateData()
  setHint(false)
  useSession.setState({ me: null, status: 'signed-out', expired, idle })
  if (broadcast) channel?.postMessage(idle ? 'idle' : 'signed-out')
}
/** Ten minutes without anyone: what is on screen goes at once, here and in the other tabs, then the server is told. */
export function closeIdle() {
  const token = useSession.getState().me?.csrfToken
  if (!token) return
  closeSession(true, false, true)
  // The server ends it by itself too, if this never arrives.
  void axios.post(`${API_BASE_URL}/auth/logout`, undefined, { withCredentials: true, timeout: 20_000, headers: { 'x-csrf-token': token } }).catch(() => undefined)
}
export async function logout() {
  try {
    await send('post', '/auth/logout')
  } finally {
    closeSession()
  }
}
