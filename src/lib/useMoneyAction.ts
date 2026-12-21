import { useEffect, useRef, useState } from 'react'
import { useUi } from '../stores/ui'
import { ApiError, get, refreshMoney, send } from './api'

export type MoneyState<T> =
  | { step: 'idle' }
  | { step: 'sending' }
  /** The request left but no answer came back: the server is being asked what happened. */
  | { step: 'checking' }
  | { step: 'done'; result: T }
  | { step: 'failed'; error: ApiError }
  /** Still no contact with the server. Nothing can be said about the operation yet. */
  | { step: 'unknown' }

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Sends one money operation. Success is only shown once the server confirms it. The key is kept for
 * the whole life of the operation, so pressing again can never record it twice. `fixedKey`: a key the
 * server derives itself (an in-person confirmation), so every device asks about the same operation.
 */
export function useMoneyAction<T>(url: string, body: unknown, fixedKey?: string) {
  const key = useRef<string | undefined>(fixedKey)
  const [state, setState] = useState<MoneyState<T>>({ step: 'idle' })

  useEffect(() => {
    useUi.setState({ paying: true })
    return () => useUi.setState({ paying: false })
  }, [])

  const finish = (result: T) => {
    setState({ step: 'done', result })
    void refreshMoney()
  }
  const check = async () => {
    setState({ step: 'checking' })
    for (const delay of [1000, 2500, 5000]) {
      await wait(delay)
      try {
        const outcome = await get<{ done: boolean; result: T }>(`/operations/outcome/${key.current}`)
        if (outcome.done) return finish(outcome.result)
        if (delay === 5000) return setState({ step: 'failed', error: new ApiError('NOT_RECORDED') })
      } catch (error) {
        if (!(error instanceof ApiError) || error.code !== 'NETWORK') break
      }
    }
    setState({ step: 'unknown' })
  }
  const submit = async () => {
    key.current ??= crypto.randomUUID()
    setState({ step: 'sending' })
    try {
      finish(await send<T>('post', url, body, key.current))
    } catch (cause) {
      const error = cause instanceof ApiError ? cause : new ApiError('INTERNAL_ERROR')
      if (error.code === 'NETWORK') return check()
      setState(error.code === 'CANCELLED' ? { step: 'idle' } : { step: 'failed', error })
    }
  }
  return { state, submit, check }
}
