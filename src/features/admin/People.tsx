import { zodResolver } from '@hookform/resolvers/zod'
import { ChevronRight, Copy, FileText, History, UserPlus, UsersRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { LoanRow, OperationList } from '../../components/financial'
import { Badge, Button, ButtonLink, Card, Empty, ErrorNote, Input, Loaded, PageTitle, Pager, Rows, Section, Segmented, Select, Sheet } from '../../components/ui'
import { useApi } from '../../lib/api'
import { formatDateTime, formatMoney } from '../../lib/format'
import type { AccessLink, Currency, Loan, Money, Operation, Page, Role, UserRow } from '../../lib/types'
import { useAction } from '../../lib/useAction'
import { useMe } from '../../stores/session'

const ROLES: Role[] = ['PARTNER', 'ADMIN', 'SUPERADMIN']
const TONE = { INVITED: 'notice', PENDING: 'notice', ACTIVE: 'positive', SUSPENDED: 'danger' } as const

export function People() {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const [page, setPage] = useState(1)
  const [adding, setAdding] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(text.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [text])
  const pendingOnly = useSearchParams()[0].get('status') === 'PENDING'
  const query = useApi<Page<UserRow>>('/admin/users', { page, ...(pendingOnly ? { status: 'PENDING' } : {}), ...(search ? { search } : {}), ...(role ? { role } : {}) })
  return (
    <>
      <PageTitle title={t('people.title')} action={<Button icon={UserPlus} aria-label={t('people.add')} onClick={() => setAdding(true)}><span className="hidden sm:inline">{t('people.add')}</span></Button>} />
      <div className="mb-5 grid grid-cols-[1fr_9rem] gap-3">
        <Input label={t('common.search')} type="search" placeholder={t('collect.searchHint')} value={text} onChange={(e) => setText(e.target.value)} />
        <Select label={t('people.role')} value={role} onChange={(e) => { setRole(e.target.value); setPage(1) }}><option value="">{t('common.all')}</option>{ROLES.map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}</Select>
      </div>
      <Loaded query={query}>
        {(d) => d.items.length === 0 ? <Empty icon={UsersRound} title={t('people.none')} /> : (
          <>
            <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
              {d.items.map((u) => (
                <li key={u.id}>
                  <Link to={`/people/${u.id}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-sunken/60 focus-visible:-outline-offset-2">
                    <span className="min-w-0 flex-1"><span className="block truncate font-medium">{u.fullName}</span><span className="block truncate text-[0.8125rem] text-muted">{u.reference} · {t(`role.${u.role}`)}</span></span>
                    {u.status !== 'ACTIVE' && <Badge tone={TONE[u.status]}>{t(`people.${u.status}`)}</Badge>}
                    <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
            <Pager page={d.page} total={d.total} limit={d.limit} onChange={setPage} />
          </>
        )}
      </Loaded>
      {adding && <UserForm onClose={() => setAdding(false)} />}
    </>
  )
}

const schema = z
  .object({ fullName: z.string().trim().min(2), phone: z.string().trim(), email: z.union([z.literal(''), z.email()]), role: z.enum(['PARTNER', 'ADMIN', 'SUPERADMIN']) })
  .refine((v) => v.phone || v.email, { path: ['phone'], message: 'people.contactNeeded' })
type Fields = z.infer<typeof schema>

function UserForm({ user, onClose }: { user?: UserRow; onClose: () => void }) {
  const { t } = useTranslation()
  const { run, busy, error } = useAction()
  const [created, setCreated] = useState<{ user: UserRow; link: AccessLink } | null>(null)
  const { register, control, handleSubmit, setValue, formState: { errors } } = useForm<Fields>({ resolver: zodResolver(schema), defaultValues: { fullName: user?.fullName ?? '', phone: user?.phone ?? '', email: user?.email ?? '', role: user?.role ?? 'PARTNER' } })
  const role = useWatch({ control, name: 'role' })
  if (created) return <LinkSheet name={created.user.fullName} link={created.link} onClose={onClose} />

  const submit = async (v: Fields) => {
    const body = { fullName: v.fullName, ...(v.phone ? { phone: v.phone } : {}), ...(v.email ? { email: v.email } : {}) }
    if (user) {
      if (await run('patch', `/admin/users/${user.id}`, body, t('common.saved'))) onClose()
    } else {
      const done = await run<{ user: UserRow; link: AccessLink }>('post', '/admin/users', { ...body, role: v.role })
      if (done) setCreated(done.result)
    }
  }
  return (
    <Sheet title={user ? t('people.edit') : t('people.add')} onClose={onClose} locked={busy}>
      <form className="space-y-5" noValidate onSubmit={(e) => void handleSubmit(submit)(e)}>
        {!user && (
          <div>
            <Segmented label={t('people.role')} value={role} onChange={(r) => setValue('role', r)} options={ROLES.map((r) => ({ value: r, label: t(`role.${r}`) }))} />
            <p className="mt-2 text-sm text-muted">{t(`people.roleHint${role}`)}</p>
          </div>
        )}
        <Input label={t('people.name')} autoComplete="off" error={errors.fullName && t('auth.required')} {...register('fullName')} />
        <Input label={t('people.phone')} type="tel" autoComplete="off" hint={t('people.phoneHint')} error={errors.phone && t('people.contactNeeded')} {...register('phone')} />
        <Input label={`${t('people.email')} (${t('common.optional')})`} type="email" autoComplete="off" error={errors.email && t('error.VALIDATION_ERROR')} {...register('email')} />
        {error ? <ErrorNote error={error} /> : null}
        <Button type="submit" className="w-full" busy={busy}>{user ? t('common.save') : t('people.create')}</Button>
      </form>
    </Sheet>
  )
}

function LinkSheet({ name, link, onClose }: { name: string; link: AccessLink; onClose: () => void }) {
  const { t } = useTranslation()
  return (
    <Sheet title={t('people.linkTitle')} onClose={onClose}>
      <p className="text-[0.9375rem] text-muted">{t('people.linkHint', { name, date: formatDateTime(link.expiresAt) })}</p>
      <p className="my-4 rounded-2xl bg-sunken p-4 text-sm break-all select-all">{link.url}</p>
      <Button className="w-full" icon={Copy} onClick={() => void navigator.clipboard.writeText(link.url).then(() => toast.success(t('common.copied')))}>{t('common.copy')}</Button>
    </Sheet>
  )
}

export function PersonDetail() {
  const { t } = useTranslation()
  const { id } = useParams()
  const me = useMe()
  const query = useApi<UserRow & { savings: { currency: Currency; amount: Money }[]; loans: Loan[]; operations: Operation[]; recorded: Operation[] }>(`/admin/users/${id}`)
  const [sheet, setSheet] = useState<'edit' | 'suspend' | 'role' | 'super' | null>(null)
  const [link, setLink] = useState<AccessLink | null>(null)
  const { run, busy, error, clear } = useAction()
  const close = () => {
    setSheet(null)
    clear()
  }
  return (
    <Loaded query={query}>
      {(u) => {
        const self = u.id === me.user.id
        return (
          <>
            <PageTitle title={u.fullName} back="/people" action={<Badge tone={TONE[u.status]}>{t(`people.${u.status}`)}</Badge>} />
            <div className="grid gap-x-8 gap-y-7 lg:grid-cols-2">
              <div className="min-w-0 space-y-6">
                <Card className="py-2">
                  <Rows rows={[
                    ...(u.status !== 'PENDING' ? u.savings.map((s): [string, React.ReactNode] => [`${t('nav.savings')} ${s.currency}`, <b key={s.currency} className="money">{formatMoney(s.amount, s.currency)}</b>]) : []),
                    [t('people.role'), t(`role.${u.role}`)], [t('operation.reference'), u.reference],
                    u.phone ? [t('people.phone'), u.phone] : null, u.email ? [t('people.email'), u.email] : null,
                    [t('people.lastLogin'), u.lastLoginAt ? formatDateTime(u.lastLoginAt) : t('people.never')],
                  ]} />
                </Card>
                {error && !sheet ? <ErrorNote error={error} /> : null}
                {u.status === 'PENDING' && (
                  <Card className="space-y-4">
                    <p className="text-[0.9375rem]">{t('people.approveHint')}</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Button busy={busy} onClick={() => void run('post', `/admin/users/${u.id}/approve`, { role: 'PARTNER' }, t('people.approved'))}>{t('people.approvePartner')}</Button>
                      <Button variant="secondary" disabled={busy} onClick={() => void run('post', `/admin/users/${u.id}/approve`, { role: 'ADMIN' }, t('people.approved'))}>{t('people.approveAdmin')}</Button>
                      <Button variant="secondary" className="sm:col-span-2" disabled={busy} onClick={() => setSheet('super')}>{t('people.approveSuper')}</Button>
                    </div>
                  </Card>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  {u.status !== 'PENDING' && <ButtonLink to={self ? '/me/fiche' : `/fiche/${u.id}`} icon={FileText} className="sm:col-span-2">{t('fiche.open')}</ButtonLink>}
                  {!self && u.status !== 'PENDING' && u.status !== 'SUSPENDED' && <ButtonLink to={`/history/new?member=${u.id}`} variant="secondary" icon={History} className="sm:col-span-2">{t('history.addFor')}</ButtonLink>}
                  <Button variant="secondary" onClick={() => setSheet('edit')}>{t('people.edit')}</Button>
                  {u.status !== 'PENDING' && u.status !== 'SUSPENDED' && <Button variant="secondary" busy={busy && !sheet} onClick={() => void run<AccessLink>('post', `/admin/users/${u.id}/link`).then((r) => r && setLink(r.result))}>{t('people.newLink')}</Button>}
                  {!self && u.status !== 'PENDING' && <Button variant="secondary" onClick={() => setSheet('role')}>{t('people.changeRole')}</Button>}
                  {!self && (u.status === 'SUSPENDED'
                    ? <Button variant="secondary" busy={busy} onClick={() => void run('post', `/admin/users/${u.id}/status`, { status: 'ACTIVE' }, t('common.saved'))}>{t('people.activate')}</Button>
                    : <Button variant="danger" onClick={() => setSheet('suspend')}>{t('people.suspend')}</Button>)}
                </div>
                {u.loans.length > 0 && <Section title={t('nav.loans')}><div className="space-y-3">{u.loans.map((l) => <LoanRow key={l.id} loan={l} to={`/loans/${l.id}`} />)}</div></Section>}
              </div>
              <div className="min-w-0 space-y-7">
                {u.operations.length > 0 && <Section title={t('home.recent')}><OperationList staff items={u.operations.map((o) => ({ ...o, partner: null }))} /></Section>}
                {u.recorded.length > 0 && <Section title={t('people.recorded')}><OperationList staff items={u.recorded} /></Section>}
              </div>
            </div>
            {sheet === 'edit' && <UserForm user={u} onClose={close} />}
            {link && <LinkSheet name={u.fullName} link={link} onClose={() => setLink(null)} />}
            {sheet === 'suspend' && (
              <Sheet title={t('people.suspendTitle')} onClose={close} locked={busy}>
                <p className="mb-5 text-[0.9375rem] text-muted">{t('people.suspendHint', { name: u.fullName })}</p>
                {error ? <div className="mb-4"><ErrorNote error={error} /></div> : null}
                <Button variant="danger" className="w-full" busy={busy} onClick={() => void run('post', `/admin/users/${u.id}/status`, { status: 'SUSPENDED' }, t('common.saved')).then((ok) => ok && close())}>{t('people.suspend')}</Button>
              </Sheet>
            )}
            {sheet === 'role' && <RoleSheet user={u} needsCode={me.user.totpEnabled} onClose={close} />}
            {sheet === 'super' && <ApproveSuperSheet user={u} needsCode={me.user.totpEnabled} onClose={close} />}
          </>
        )
      }}
    </Loaded>
  )
}

/** Any role to any other. The server refuses one's own role and the last superadmin, and keeps the reason. */
function RoleSheet({ user, needsCode, onClose }: { user: UserRow; needsCode: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const choices = ROLES.filter((r) => r !== user.role)
  const [role, setRole] = useState<Role>(choices[0]!)
  const [reason, setReason] = useState('')
  const [code, setCode] = useState('')
  const { run, busy, error } = useAction()
  const askCode = role === 'SUPERADMIN' && needsCode
  const ready = reason.trim().length >= 3 && (!askCode || code.trim().length >= 6)
  return (
    <Sheet title={t('people.roleTitle', { name: user.fullName })} onClose={onClose} locked={busy}>
      <form className="space-y-5" onSubmit={(e) => {
        e.preventDefault()
        void run('post', `/admin/users/${user.id}/role`, { role, reason: reason.trim(), ...(askCode ? { code: code.trim() } : {}) }, t('common.saved')).then((ok) => ok && onClose())
      }}>
        <Segmented label={t('people.newRole')} value={role} onChange={setRole} options={choices.map((r) => ({ value: r, label: t(`role.${r}`) }))} />
        <p className="text-[0.9375rem] text-muted">{t(`people.roleHint${role}`)}</p>
        <Input label={t('people.reason')} hint={t('people.reasonHint')} value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
        {askCode && <Input label={t('people.code')} hint={t('people.codeHint')} autoComplete="one-time-code" inputMode="text" value={code} maxLength={20} onChange={(e) => setCode(e.target.value)} />}
        <p className="rounded-2xl bg-sunken px-4 py-3 text-sm">{t('people.roleNote', { name: user.fullName })}</p>
        {error ? <ErrorNote error={error} /> : null}
        <Button type="submit" className="w-full" busy={busy} disabled={!ready}>{t('people.changeRole')}</Button>
      </form>
    </Sheet>
  )
}

/** A self-registered account opened directly as superadmin: the strongest role, so it is asked for apart. */
function ApproveSuperSheet({ user, needsCode, onClose }: { user: UserRow; needsCode: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const [code, setCode] = useState('')
  const { run, busy, error } = useAction()
  return (
    <Sheet title={t('people.approveSuper')} onClose={onClose} locked={busy}>
      <form className="space-y-5" onSubmit={(e) => {
        e.preventDefault()
        void run('post', `/admin/users/${user.id}/approve`, { role: 'SUPERADMIN', ...(needsCode ? { code: code.trim() } : {}) }, t('people.approved')).then((ok) => ok && onClose())
      }}>
        <p className="text-[0.9375rem]"><b>{user.fullName}</b> · {user.reference}</p>
        <p className="text-[0.9375rem] text-muted">{t('people.approveSuperHint')}</p>
        <p className="rounded-2xl bg-sunken px-4 py-3 text-sm">{t('people.approveHint')}</p>
        {needsCode && <Input label={t('people.code')} hint={t('people.codeHint')} autoComplete="one-time-code" value={code} maxLength={20} onChange={(e) => setCode(e.target.value)} />}
        {error ? <ErrorNote error={error} /> : null}
        <Button type="submit" className="w-full" busy={busy} disabled={needsCode && code.trim().length < 6}>{t('people.approveSuper')}</Button>
      </form>
    </Sheet>
  )
}
