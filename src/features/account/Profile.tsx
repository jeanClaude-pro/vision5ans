import { Download, FileText, KeyRound, LogOut, MonitorSmartphone, ShieldCheck } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { LanguageSwitch } from '../../components/LanguageSwitch'
import { MembershipCard } from '../../components/MembershipCard'
import { Button, ButtonLink, Card, ErrorNote, Input, Loaded, PageTitle, PasswordInput, Section, Segmented, Sheet } from '../../components/ui'
import { get, logout, useApi } from '../../lib/api'
import { formatDateTime } from '../../lib/format'
import type { Me } from '../../lib/types'
import { useAction } from '../../lib/useAction'
import { useMe, useSession } from '../../stores/session'
import { useUi } from '../../stores/ui'

interface Device { id: string; userAgent: string | null; lastSeenAt: string; current: boolean }
const deviceName = (ua: string | null) => {
  const browser = /Edg\//.test(ua ?? '') ? 'Edge' : /Firefox\//.test(ua ?? '') ? 'Firefox' : /Chrome\//.test(ua ?? '') ? 'Chrome' : /Safari\//.test(ua ?? '') ? 'Safari' : 'Web'
  const system = /Android/.test(ua ?? '') ? 'Android' : /iPhone|iPad/.test(ua ?? '') ? 'iOS' : /Windows/.test(ua ?? '') ? 'Windows' : /Mac OS/.test(ua ?? '') ? 'macOS' : /Linux/.test(ua ?? '') ? 'Linux' : ''
  return [browser, system].filter(Boolean).join(', ')
}

export function Profile() {
  const { t } = useTranslation()
  const { user } = useMe()
  const { theme, setTheme } = useUi()
  const [sheet, setSheet] = useState<'password' | 'totp' | null>(null)
  const sessions = useApi<{ items: Device[] }>('/auth/sessions')
  const { run, busy } = useAction()
  return (
    <>
      <PageTitle title={t('profile.title')} action={<Button variant="danger" icon={LogOut} className="min-h-10 rounded-xl px-3 sm:px-4" onClick={() => void logout().catch(() => undefined)}>{t('profile.logout')}</Button>} />
      <div className="grid gap-x-8 gap-y-8 lg:grid-cols-2">
        <div className="min-w-0 space-y-8">
          <Card><p className="text-xl font-bold tracking-tight">{user.fullName}</p><p className="mt-1 text-muted">{user.reference} · {t(`role.${user.role}`)}</p>{(user.phone ?? user.email) && <p className="text-muted">{user.phone ?? user.email}</p>}</Card>
          <Section title={t('fiche.mine')} hint={t(user.role === 'ADMIN' ? 'fiche.adminNote' : 'fiche.profileHint')}><ButtonLink variant="secondary" icon={FileText} to={user.role === 'PARTNER' ? '/fiche' : '/me/fiche'}>{t('fiche.open')}</ButtonLink></Section>
          <Section title={t('profile.card')}><MembershipCard /></Section>
        </div>
        <div className="min-w-0 space-y-8">
          <Section title={t('profile.preferences')}>
            <Card className="space-y-5">
              <LanguageSwitch showLabel />
              <Segmented label={t('profile.theme')} value={theme} onChange={setTheme} options={(['light', 'dark', 'system'] as const).map((v) => ({ value: v, label: t(`profile.${v}`) }))} />
              <InstallApp />
            </Card>
          </Section>
          <Section title={t('profile.security')}>
            <Card className="divide-y divide-line py-1">
              <Line icon={<KeyRound className="size-5" aria-hidden />} title={t('auth.password')}><Button variant="quiet" className="px-3" onClick={() => setSheet('password')}>{t('people.edit')}</Button></Line>
              <Line icon={<ShieldCheck className="size-5" aria-hidden />} title={t('profile.twoFactor')} note={t(user.totpEnabled ? 'profile.on' : 'profile.off')}>
                {user.totpEnabled
                  ? <Button variant="quiet" className="px-3" busy={busy} onClick={() => void run('post', '/auth/2fa/disable').then(reloadMe)}>{t('profile.disable')}</Button>
                  : <Button variant="quiet" className="px-3" onClick={() => setSheet('totp')}>{t('profile.enable')}</Button>}
              </Line>
            </Card>
          </Section>
          <Section title={t('profile.sessions')} hint={t('profile.sessionsHint')}>
            <Loaded query={sessions}>
              {({ items }) => (
                <Card className="divide-y divide-line py-1">
                  {items.map((s) => (
                    <Line key={s.id} icon={<MonitorSmartphone className="size-5" aria-hidden />} title={deviceName(s.userAgent)} note={s.current ? t('profile.thisDevice') : formatDateTime(s.lastSeenAt)}>
                      {!s.current && <Button variant="quiet" className="px-3" busy={busy} onClick={() => void run('delete', `/auth/sessions/${s.id}`)}>{t('profile.revoke')}</Button>}
                    </Line>
                  ))}
                </Card>
              )}
            </Loaded>
          </Section>
        </div>
      </div>
      {sheet === 'password' && <PasswordSheet onClose={() => setSheet(null)} />}
      {sheet === 'totp' && <TotpSheet onClose={() => setSheet(null)} />}
    </>
  )
}
const reloadMe = async () => useSession.setState({ me: await get<Me>('/auth/me') })

const Line = ({ icon, title, note, children }: { icon: ReactNode; title: string; note?: string; children?: ReactNode }) => (
  <div className="flex min-h-16 items-center gap-3 py-2"><span className="text-muted">{icon}</span><div className="min-w-0 flex-1"><p className="truncate font-medium">{title}</p>{note && <p className="text-[0.8125rem] text-muted">{note}</p>}</div>{children}</div>
)

function PasswordSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const { run, busy, error } = useAction()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  return (
    <Sheet title={t('profile.password')} onClose={onClose} locked={busy}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void run('post', '/auth/password', { current, next }, t('profile.passwordDone')).then((ok) => ok && onClose()) }}>
        <PasswordInput label={t('profile.current')} autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        <PasswordInput label={t('profile.next')} hint={t('profile.passwordHint')} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
        {error ? <ErrorNote error={error} /> : null}
        <Button type="submit" className="w-full" busy={busy} disabled={!current || next.length < 10}>{t('common.save')}</Button>
      </form>
    </Sheet>
  )
}

function TotpSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const { run, busy, error } = useAction()
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null)
  const [codes, setCodes] = useState<string[] | null>(null)
  const [code, setCode] = useState('')
  if (codes) {
    const finish = () => void reloadMe().finally(onClose)
    return (
      <Sheet title={t('profile.recovery')} onClose={finish}>
        <p className="text-[0.9375rem] text-muted">{t('profile.recoveryHint')}</p>
        <ul className="my-5 grid grid-cols-2 gap-2 text-center font-mono text-[0.9375rem]">{codes.map((c) => <li key={c} className="rounded-xl bg-sunken py-2.5">{c}</li>)}</ul>
        <Button className="w-full" onClick={finish}>{t('profile.recoveryDone')}</Button>
      </Sheet>
    )
  }
  return (
    <Sheet title={t('profile.twoFactor')} onClose={onClose} locked={busy}>
      <p className="text-[0.9375rem] text-muted">{t('profile.scanApp')}</p>
      {!setup ? (
        <div className="mt-5 space-y-4">{error ? <ErrorNote error={error} /> : null}<Button className="w-full" busy={busy} onClick={() => void run<{ secret: string; qr: string }>('post', '/auth/2fa/setup').then((r) => r && setSetup(r.result))}>{t('common.continue')}</Button></div>
      ) : (
        <form className="mt-5 space-y-5" onSubmit={(e) => { e.preventDefault(); void run<{ recoveryCodes: string[] }>('post', '/auth/2fa/enable', { code }).then((r) => r && setCodes(r.result.recoveryCodes)) }}>
          <img src={setup.qr} alt="" className="mx-auto size-48 rounded-2xl bg-white p-2" />
          <p className="text-center text-sm text-muted">{t('profile.secret')}<br /><span className="font-mono break-all text-ink select-all">{setup.secret}</span></p>
          <Input label={t('profile.code')} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          {error ? <ErrorNote error={error} /> : null}
          <Button type="submit" className="w-full" busy={busy} disabled={code.length !== 6}>{t('profile.enable')}</Button>
        </form>
      )}
    </Sheet>
  )
}

interface InstallEvent extends Event { prompt: () => Promise<unknown> }
let installEvent: InstallEvent | null = null
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  installEvent = e as InstallEvent
})

/** Android and desktop can install from a button. On iPhone, only the Share menu can. */
function InstallApp() {
  const { t } = useTranslation()
  const [event, setEvent] = useState(installEvent)
  useEffect(() => {
    const update = () => setEvent(installEvent)
    window.addEventListener('beforeinstallprompt', update)
    return () => window.removeEventListener('beforeinstallprompt', update)
  }, [])
  if (window.matchMedia('(display-mode: standalone)').matches) return null
  if (event) return <Button variant="secondary" icon={Download} className="w-full" onClick={() => void event.prompt().then(() => { installEvent = null; setEvent(null) })}>{t('profile.install')}</Button>
  return /iPhone|iPad/.test(navigator.userAgent) ? <p className="text-sm text-muted">{t('profile.installIos')}</p> : null
}
