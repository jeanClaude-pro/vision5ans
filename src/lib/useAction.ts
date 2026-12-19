import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { ApiError, queryClient, refreshMoney, send } from './api'

/**
 * For decisions that move no money. The key is kept until the server answers, so a second press
 * after a lost answer repeats the same request instead of starting a new one.
 */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const pending = useRef<{ id: string; key: string } | null>(null)

  async function run<T>(method: 'post' | 'put' | 'patch' | 'delete', url: string, body?: unknown, success?: string): Promise<{ result: T } | null> {
    const id = `${method} ${url} ${JSON.stringify(body)}`
    if (pending.current?.id !== id) pending.current = { id, key: crypto.randomUUID() }
    setBusy(true)
    setError(null)
    try {
      const result = await send<T>(method, url, body, pending.current.key)
      pending.current = null
      if (success) toast.success(success)
      void (url.startsWith('/admin/policy') || url.startsWith('/admin/settings') || url.startsWith('/auth') ? queryClient.invalidateQueries() : refreshMoney())
      return { result }
    } catch (cause) {
      if (!(cause instanceof ApiError && cause.code === 'NETWORK')) pending.current = null
      if (!(cause instanceof ApiError && cause.code === 'CANCELLED')) setError(cause)
      return null
    } finally {
      setBusy(false)
    }
  }
  return { run, busy, error, clear: () => setError(null) }
}
