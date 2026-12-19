import { Link2Off } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { Button, ButtonLink, Empty, ErrorNote, PasswordInput, Skeleton } from '../../components/ui'
import { ApiError, closeSession, send } from '../../lib/api'
import { AuthLayout } from './AuthLayout'

interface Info { purpose: 'ACTIVATE' | 'RESET'; fullName: string; reference: string }

export function Activate() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [token] = useState(() => window.location.hash.slice(1))
  const [info, setInfo] = useState<Info | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    send<Info>('post', '/auth/link', { token }).then(setInfo, setError)
  }, [token])

  const submit = async () => {
    setBusy(true)
    setError(null)
    try {
      await send('post', '/auth/link/use', { token, password })
      closeSession()
      void navigate('/login', { replace: true, state: { ready: true } })
    } catch (cause) {
      setError(cause)
    } finally {
      setBusy(false)
    }
  }
  const dead = !info && error instanceof ApiError && error.code !== 'NETWORK'
  return (
    <AuthLayout>
      {dead ? (
        <Empty icon={Link2Off} title={t('auth.invalidLink')} hint={t('auth.invalidLinkHint')} action={<ButtonLink to="/login" variant="secondary">{t('auth.toLogin')}</ButtonLink>} />
      ) : !info ? (
        error ? <ErrorNote error={error} /> : <Skeleton className="h-60" />
      ) : (
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void submit() }}>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{info.purpose === 'ACTIVATE' ? t('auth.activate', { name: info.fullName.split(' ')[0] }) : t('auth.reset')}</h1>
            <p className="mt-2 text-muted">{info.purpose === 'ACTIVATE' ? t('auth.activateHint') : info.fullName}</p>
          </div>
          <input type="text" autoComplete="username" value={info.reference} readOnly hidden />
          <PasswordInput label={t('profile.next')} hint={t('profile.passwordHint')} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          {error ? <ErrorNote error={error} /> : null}
          <Button type="submit" className="w-full" busy={busy} disabled={password.length < 10}>{t('auth.choose')}</Button>
        </form>
      )}
    </AuthLayout>
  )
}
