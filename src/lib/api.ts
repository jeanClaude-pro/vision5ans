import { QueryClient, useInfiniteQuery, useQuery, type Query } from '@tanstack/react-query'
import axios, { AxiosError, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios'
import { useSession } from '../stores/session'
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
  const token = useSession.getState().me?.csrfToken
  if (token && config.method !== 'get') config.headers.set('x-csrf-token', token)
  return config
})

/** Opens the password dialog. Set by <StepUp/>; resolves to false when the person gives up. */
export const stepUp: { ask: () => Promise<boolean> } = { ask: () => Promise.resolve(false) }

let refreshing: Promise<boolean> | null = null
export function refreshSession() {
  refreshing ??= axios
    .post<Me>(`${API_BASE_URL}/auth/refresh`, undefined, { withCredentials: true })
    .then(({ data }) => {
      const previous = useSession.getState().me
      if (previous && previous.user.id !== data.user.id) clearPrivateData()
      useSession.setState({ me: data, ready: true })
      return true
    })
    .catch((error: AxiosError) => {
      // Only a clear refusal ends the session. A network or server failure says nothing about it.
      if (error.response && [401, 403].includes(error.response.status)) closeSession(false)
      return false
    })
    .finally(() => {
      refreshing = null
    })
  return refreshing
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
  if (!error.response || (error.response.status >= 502 && !code)) throw new ApiError('NETWORK')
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
export function useHistory<T>(url: string, params: Record<string, unknown> = {}) {
  const userId = useSession((s) => s.me?.user.id)
  const query = useInfiniteQuery({
    queryKey: [userId, url, { ...params, history: true }],
    queryFn: ({ signal, pageParam }) => get<Slice<T>>(url, { params: { ...params, ...(pageParam ? { cursor: pageParam } : {}) }, signal }),
    initialPageParam: '',
    getNextPageParam: (page) => page.next,
    enabled: Boolean(userId),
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
channel?.addEventListener('message', () => closeSession(false))

function clearPrivateData() {
  void queryClient.cancelQueries()
  queryClient.clear()
}
export function openSession(me: Me) {
  clearPrivateData()
  useSession.setState({ me, ready: true })
}
/** Removes everything private from memory, here and in the other tabs. */
export function closeSession(broadcast = true) {
  clearPrivateData()
  useSession.setState({ me: null, ready: true })
  if (broadcast) channel?.postMessage('signed-out')
}
export async function logout() {
  try {
    await send('post', '/auth/logout')
  } finally {
    closeSession()
  }
}
