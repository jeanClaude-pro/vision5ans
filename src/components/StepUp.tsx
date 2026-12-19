import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { send, stepUp } from '../lib/api'
import { Button, ErrorNote, PasswordInput, Sheet } from './ui'

/** Asks for the password when the server wants a fresh confirmation, then lets the request continue. */
export function StepUp() {
  const { t } = useTranslation()
  const [resolve, setResolve] = useState<((ok: boolean) => void) | null>(null)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  useEffect(() => {
    stepUp.ask = () => new Promise<boolean>((r) => setResolve(() => r))
    return () => {
      stepUp.ask = () => Promise.resolve(false)
    }
  }, [])
  if (!resolve) return null

  const finish = (ok: boolean) => {
    resolve(ok)
    setResolve(null)
    setPassword('')
    setError(null)
  }
  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      await send('post', '/auth/step-up', { password })
      finish(true)
    } catch (cause) {
      setError(cause)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Sheet title={t('auth.stepUp')} onClose={() => finish(false)}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <p className="text-[0.9375rem] text-muted">{t('auth.stepUpHint')}</p>
        <PasswordInput label={t('auth.password')} autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
        {error ? <ErrorNote error={error} /> : null}
        <Button type="submit" className="w-full" busy={busy} disabled={!password}>{t('common.confirm')}</Button>
      </form>
    </Sheet>
  )
}
