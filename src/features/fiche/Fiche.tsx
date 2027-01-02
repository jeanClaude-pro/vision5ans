import { CircleAlert, CircleCheck, Download, History, Plus, QrCode, ReceiptText, Undo2 } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams, useSearchParams } from 'react-router-dom'
import { ExportFiche } from '../../components/ExportFiche'
import { Amount, LoanBadge, OperationList, OperationSheet, OriginBadge, RequestCard } from '../../components/financial'
import { LoanFacts, LoanProgress } from '../../components/Loan'
import { PaymentSheet } from '../../components/MoneyFlow'
import { Badge, Button, ButtonLink, Card, Empty, Input, Loaded, PageTitle, Pager, Rows, Section, Segmented, Select, Sheet } from '../../components/ui'
import { useApi } from '../../lib/api'
import { cx } from '../../lib/cx'
import { addDaysTo, formatDay, initials, isZero, localDay } from '../../lib/format'
import type { Fiche as FicheData, FicheContributions, FicheLoan, Money, Operation, Page, Statement, StatementRow } from '../../lib/types'
import { useMe } from '../../stores/session'

const TABS = ['summary', 'contributions', 'loans', 'statement'] as const
type Tab = (typeof TABS)[number]
const STANDING = { UP_TO_DATE: 'positive', BORROWING: 'notice', OVERDUE: 'danger' } as const
const STATUS = { ACTIVE: 'positive', SUSPENDED: 'danger', INVITED: 'notice', PENDING: 'notice' } as const

/**
 * The financial record of one member: their own, or any member's for staff. Every figure comes from the
 * server; nothing is added up here.
 */
export function Fiche() {
  const { t } = useTranslation()
  const { id } = useParams()
  const { user } = useMe()
  const [params, setParams] = useSearchParams()
  const own = !id || id === user.id
  const member = own ? 'me' : id
  const tab = (TABS as readonly string[]).includes(params.get('tab') ?? '') ? (params.get('tab') as Tab) : 'summary'
  const [sheet, setSheet] = useState<'EXPORT' | 'QR' | 'REPAY' | null>(null)
  const query = useApi<FicheData>(`/fiche/${member}`)
  // Only an admin repays from here: partners and superadmins do it from their own home page.
  const mayRepay = own && user.role === 'ADMIN'
  const loans = useApi<Page<FicheLoan>>(mayRepay ? '/fiche/me/loans' : null, { limit: 100 })
  const running = loans.data?.items.filter((l) => l.status === 'ACTIVE') ?? []
  return (
    <Loaded query={query}>
      {(f) => (
        <>
          <PageTitle title={own ? t('fiche.mine') : f.member.fullName} {...(own ? (user.role === 'ADMIN' ? { back: '/profile' } : {}) : { back: user.role === 'ADMIN' ? `/collect/${f.member.id}` : `/people/${f.member.id}` })}
            action={<Button variant="secondary" icon={Download} className="px-4" aria-label={t('fiche.export')} onClick={() => setSheet('EXPORT')}><span className="hidden sm:inline">{t('fiche.export')}</span></Button>} />
          <Identity f={f} onQr={() => setSheet('QR')} />
          {own && user.role === 'ADMIN' && <p className="mt-4 rounded-2xl bg-notice-tint px-4 py-3 text-sm text-notice">{t('fiche.adminNote')}</p>}
          {!own && <div className="mt-4 flex flex-wrap gap-3"><ButtonLink variant="secondary" icon={History} to={`/history/new?member=${f.member.id}`}>{t('history.addFor')}</ButtonLink></div>}
          {mayRepay && running.length > 0 && <Button className="mt-4" icon={Undo2} onClick={() => setSheet('REPAY')}>{t('request.titleRepayment')}</Button>}
          <div className="sticky top-16 z-10 -mx-4 my-6 bg-ground/90 px-4 py-2 backdrop-blur-xl sm:top-[4.5rem] sm:mx-0 sm:px-0">
            <Segmented showLabel={false} label={t('fiche.title')} value={tab} onChange={(v) => setParams({ tab: v }, { replace: true })} options={TABS.map((k) => ({ value: k, label: t(`fiche.tab.${k}`) }))} />
          </div>
          {tab === 'summary' && <Summary f={f} />}
          {tab === 'contributions' && <Contributions member={member} f={f} />}
          {tab === 'loans' && <Loans member={member} />}
          {tab === 'statement' && <StatementView member={member} />}
          {sheet === 'EXPORT' && <ExportFiche member={member} reference={f.member.reference} onClose={() => setSheet(null)} />}
          {sheet === 'REPAY' && <PaymentSheet kind="REPAYMENT" loans={running} title={t('request.titleRepayment')} onClose={() => setSheet(null)} />}
          {sheet === 'QR' && f.member.token && (
            <Sheet title={t('profile.card')} onClose={() => setSheet(null)}>
              <div className="mx-auto w-fit rounded-3xl bg-white p-4 shadow-card"><QRCodeSVG value={f.member.token} size={220} level="M" fgColor="#064E3B" title={f.member.reference} /></div>
              <p className="mt-4 text-center font-semibold">{f.member.reference}</p>
              <p className="mt-1 text-center text-sm text-muted">{t('profile.cardHint')}</p>
            </Sheet>
          )}
        </>
      )}
    </Loaded>
  )
}

function Identity({ f, onQr }: { f: FicheData; onQr: () => void }) {
  const { t } = useTranslation()
  const m = f.member
  return (
    <Card>
      <div className="flex items-start gap-4">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-emerald-deep text-lg font-bold text-white" aria-hidden>{initials(m.fullName)}</span>
        <div className="min-w-0 flex-1">
          <p className="text-lg leading-tight font-bold tracking-tight break-words">{m.fullName}</p>
          <p className="mt-0.5 text-[0.9375rem] font-semibold text-brand">{m.reference}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge tone={STATUS[m.status]}>{t(`people.${m.status}`)}</Badge><Badge tone="neutral">{t(`role.${m.role}`)}</Badge><Badge tone={STANDING[f.standing]}>{t(`fiche.standing.${f.standing}`)}</Badge>
          </div>
        </div>
        {m.token && <button type="button" onClick={onQr} aria-label={t('home.card')} className="grid size-12 shrink-0 place-items-center rounded-2xl bg-tint text-brand hover:brightness-95"><QrCode className="size-6" aria-hidden /></button>}
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-line pt-4 text-sm sm:grid-cols-4">
        <Fact label={t('fiche.registered')}>{formatDay(m.registeredOn)}</Fact>
        <Fact label={t('fiche.since')}>{m.memberSince ? formatDay(m.memberSince) : '–'}</Fact>
        <Fact label={t('fiche.firstContribution')}>{f.firstContributionOn ? formatDay(f.firstContributionOn) : '–'}</Fact>
        {m.phone && <Fact label={t('people.phone')}>{m.phone}</Fact>}
      </dl>
    </Card>
  )
}
const Fact = ({ label, children }: { label: string; children: React.ReactNode }) => <div className="min-w-0"><dt className="text-[0.8125rem] text-muted">{label}</dt><dd className="mt-0.5 font-semibold break-words">{children}</dd></div>

function Tile({ label, value, hint, strong, tone }: { label: string; value: Money; hint?: React.ReactNode; strong?: boolean; tone?: string | undefined }) {
  return (
    <div className={cx('min-w-0 rounded-3xl p-4 sm:p-5', strong ? 'bg-emerald-deep text-white' : 'border border-line bg-surface')}>
      <p className={cx('text-sm', strong ? 'text-white/80' : 'text-muted')}>{label}</p>
      <Amount value={value} currency="USD" className={cx('mt-1 block text-[1.375rem] leading-tight font-bold tracking-tight sm:text-2xl', tone)} />
      {hint && <p className={cx('mt-1 text-[0.8125rem]', strong ? 'text-white/80' : 'text-muted')}>{hint}</p>}
    </div>
  )
}

function Summary({ f }: { f: FicheData }) {
  const { t } = useTranslation()
  const money = (v: Money) => <Amount value={v} currency="USD" />
  const last = (x: FicheData['lastContribution']) => (x ? <>{money(x.amount)}<span className="block text-[0.8125rem] font-normal text-muted">{formatDay(x.on)}</span></> : '–')
  const next = f.nextDeadline
  return (
    <div className="space-y-7">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile strong label={t('fiche.savings')} value={f.savings} hint={t('fiche.savingsHint')} />
        <Tile label={t('fiche.contributed')} value={f.contributed} hint={t('fiche.payments', { count: f.contributionCount })} />
        <Tile label={t('fiche.outstanding')} value={f.outstanding} tone={f.overdueLoans ? 'text-danger' : undefined} hint={isZero(f.interestDue) ? t('fiche.loansRunning', { count: f.activeLoans }) : <>{t('loan.interestDue')} : {money(f.interestDue)}</>} />
        <Tile label={t('fiche.borrowed')} value={f.borrowed} hint={t('fiche.loansTaken', { count: f.loanCount })} />
      </div>
      {next && (
        <div className={cx('flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-3xl border p-5', next.overdue ? 'border-danger/40 bg-danger-tint text-danger' : 'border-line bg-surface')}>
          <span className="font-semibold">{t('fiche.next')}</span>
          <span>{next.overdue ? t('loan.lateSince', { date: formatDay(next.on) }) : t('loan.dueOn', { date: formatDay(next.on) })}{next.daysLeft !== null && !next.overdue && ` · ${t('fiche.daysLeft', { count: next.daysLeft })}`}</span>
          <span className="text-xl font-bold">{money(next.amount)}</span>
        </div>
      )}
      <div className="grid gap-x-8 gap-y-7 lg:grid-cols-2">
        <Section title={t('savings.payments')}>
          <Card className="py-2"><Rows rows={[
            [t('fiche.contributed'), <b key="c">{money(f.contributed)}</b>],
            !isZero(f.contributedBefore) && [t('fiche.before'), money(f.contributedBefore)],
            f.pendingContributions.count > 0 && [t('savings.pending'), <span key="p" className="text-notice">{money(f.pendingContributions.total)}</span>],
            [t('savings.last'), last(f.lastContribution)],
          ]} /></Card>
        </Section>
        <Section title={t('nav.loans')}>
          <Card className="py-2"><Rows rows={[
            [t('fiche.loanCount'), f.loanCount], [t('loan.stage.ACTIVE'), f.activeLoans], [t('loan.stage.REPAID'), f.repaidLoans], [t('loan.stage.OVERDUE'), <span key="o" className={f.overdueLoans ? 'text-danger' : undefined}>{f.overdueLoans}</span>],
            [t('fiche.repaid'), money(f.repaid)], [t('loan.interestPaid'), money(f.interestPaid)], [t('fiche.lastRepayment'), last(f.lastRepayment)],
          ]} /></Card>
        </Section>
      </div>
      {f.archive.map((a) => (
        <Section key={a.currency} title={t('fiche.archive')} hint={t('fiche.archiveHint')}>
          <Card className="py-2"><Rows rows={[[t('fiche.savings'), <Amount key="s" value={a.savings} currency={a.currency} />], !isZero(a.debt) && [t('home.debt'), <Amount key="d" value={a.debt} currency={a.currency} />]]} /></Card>
        </Section>
      ))}
      <p className={cx('flex items-center gap-2 text-sm', f.reconciled ? 'text-muted' : 'font-medium text-danger')} role={f.reconciled ? undefined : 'alert'}>
        {f.reconciled ? <CircleCheck className="size-4 shrink-0 text-positive" aria-hidden /> : <CircleAlert className="size-4 shrink-0" aria-hidden />}{t(f.reconciled ? 'fiche.reconciled' : 'fiche.notReconciled')}
      </p>
    </div>
  )
}

const RANGES = ['all', 'today', 'week', 'month', 'year', 'custom'] as const
type Range = (typeof RANGES)[number]
/** From the choice of a period to two days, and back to everything. */
function usePeriod() {
  const today = localDay()
  const [range, setRange] = useState<Range>('all')
  const [custom, setCustom] = useState<{ from: string; to: string }>({ from: `${today.slice(0, 4)}-01-01`, to: today })
  const weekday = (new Date().getDay() + 6) % 7
  const days = { all: {}, today: { from: today, to: today }, week: { from: addDaysTo(today, -weekday), to: today }, month: { from: `${today.slice(0, 8)}01`, to: today }, year: { from: `${today.slice(0, 4)}-01-01`, to: today }, custom }[range]
  const valid = range !== 'custom' || Boolean(custom.from && custom.to && custom.from <= custom.to)
  return { range, setRange, custom, setCustom, params: valid ? days : {}, today }
}
function PeriodPicker({ p, onChange, children }: { p: ReturnType<typeof usePeriod>; onChange: () => void; children?: React.ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="mb-5 grid grid-cols-2 items-end gap-3 md:grid-cols-4">
      <Select label={t('report.period')} value={p.range} onChange={(e) => { p.setRange(e.target.value as Range); onChange() }}>{RANGES.map((r) => <option key={r} value={r}>{t(`fiche.range.${r}`)}</option>)}</Select>
      {children}
      {p.range === 'custom' && <><Input label={t('common.from')} type="date" max={p.custom.to || p.today} value={p.custom.from} onChange={(e) => { p.setCustom({ ...p.custom, from: e.target.value }); onChange() }} /><Input label={t('common.to')} type="date" min={p.custom.from} max={p.today} value={p.custom.to} onChange={(e) => { p.setCustom({ ...p.custom, to: e.target.value }); onChange() }} /></>}
    </div>
  )
}

function Contributions({ member, f }: { member: string; f: FicheData }) {
  const { t } = useTranslation()
  const period = usePeriod()
  const [page, setPage] = useState(1)
  const [state, setState] = useState('')
  const query = useApi<FicheContributions>(`/fiche/${member}/contributions`, { page, ...period.params, ...(state ? { state } : {}) })
  return (
    <Section title={t('fiche.contributionHistory')}>
      <PeriodPicker p={period} onChange={() => setPage(1)}>
        <Select label={t('common.status')} value={state} onChange={(e) => { setState(e.target.value); setPage(1) }}>
          <option value="">{t('common.all')}</option>{(['CONFIRMED', 'REVERSED', 'HISTORICAL'] as const).map((s) => <option key={s} value={s}>{t(`fiche.state.${s}`)}</option>)}
        </Select>
      </PeriodPicker>
      <Loaded query={query}>
        {(d) => (
          <div className="space-y-5">
            <Card className="py-2"><Rows rows={[
              [t('fiche.confirmedInList'), <b key="t"><Amount value={d.confirmed} currency="USD" /></b>], !isZero(d.reversed) && [t('fiche.state.REVERSED'), <Amount key="r" value={d.reversed} currency="USD" />],
              [t('fiche.savings'), <Amount key="s" value={f.savings} currency="USD" />],
            ]} /></Card>
            {d.pending.length > 0 && <Section title={t('savings.pending')} hint={t('fiche.pendingHint')}><ul className="space-y-3">{d.pending.map((r) => <RequestCard key={r.id} request={r} />)}</ul></Section>}
            {d.items.length ? <OperationList items={d.items} detailed /> : <Empty icon={Plus} title={t('operation.noMatch')} />}
            <Pager page={d.page} total={d.total} limit={d.limit} onChange={setPage} />
          </div>
        )}
      </Loaded>
    </Section>
  )
}

function Loans({ member }: { member: string }) {
  const { t } = useTranslation()
  const [page, setPage] = useState(1)
  const query = useApi<Page<FicheLoan>>(`/fiche/${member}/loans`, { page })
  return (
    <Section title={t('fiche.loanHistory')}>
      <Loaded query={query}>
        {(d) => d.items.length === 0 ? <Empty icon={ReceiptText} title={t('fiche.noLoans')} /> : (
          <div className="space-y-4">
            {d.items.map((l) => <LoanCard key={l.id} loan={l} />)}
            <Pager page={d.page} total={d.total} limit={d.limit} onChange={setPage} />
          </div>
        )}
      </Loaded>
    </Section>
  )
}

function LoanCard({ loan }: { loan: FicheLoan }) {
  const { t } = useTranslation()
  const money = (v: Money) => <Amount value={v} currency={loan.currency} />
  return (
    <details className="group rounded-3xl border border-line bg-surface shadow-card">
      <summary className="list-none p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0"><p className="font-semibold">{loan.reference}{loan.originalRef && <span className="font-normal text-muted"> · {loan.originalRef}</span>}</p>
            <p className="mt-0.5 text-[0.8125rem] text-muted">{loan.missing.includes('DATE') ? t('origin.HISTORICAL') : loan.disbursedOn ? t('fiche.receivedOn', { date: formatDay(loan.disbursedOn) }) : t('fiche.askedOn', { date: formatDay(loan.createdAt) })}</p></div>
          <span className="flex shrink-0 flex-col items-end gap-1.5"><LoanBadge loan={loan} /><OriginBadge origin={loan.origin} /></span>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4">
          <Fact label={t('loan.borrowed')}>{money(loan.amount)}</Fact><Fact label={t('fiche.repaid')}>{money(loan.principalPaid)}</Fact><Fact label={t('loan.principalLeft')}>{money(loan.principalOutstanding)}</Fact><Fact label={t('operation.interest')}>{money(loan.interestTotal)}</Fact>
        </dl>
        {loan.disbursedOn && <LoanProgress loan={loan} className="mt-4" />}
        <p className="mt-3 text-sm font-semibold text-brand group-open:hidden">{t('fiche.showDetail')}</p>
      </summary>
      <div className="space-y-5 border-t border-line p-4 sm:p-5">
        <LoanFacts loan={loan} />
        {loan.movements.length > 0 && <div><p className="mb-3 font-semibold">{t('fiche.movements')}</p><OperationList items={loan.movements} detailed /></div>}
      </div>
    </details>
  )
}

function StatementView({ member }: { member: string }) {
  const { t } = useTranslation()
  const period = usePeriod()
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState<string | null>(null)
  const query = useApi<Statement>(`/fiche/${member}/statement`, { page, limit: 25, ...period.params })
  const detail = useApi<Operation>(open ? `/operations/${open}` : null)
  const name = (r: StatementRow) => `${t(`operation.${r.type}`)}${r.of ? ` (${t(`operation.${r.of}`).toLowerCase()})` : ''}`
  /** A sign and a word, never colour alone. */
  const change = (r: StatementRow) => (isZero(r.savingsChange) ? r.capitalChange : r.savingsChange)
  const signed = (v: Money) => (v.startsWith('-') || isZero(v) ? '' : '+')
  return (
    <Section title={t('fiche.statementTitle')} hint={t('fiche.statementHint')}>
      <PeriodPicker p={period} onChange={() => setPage(1)} />
      <Loaded query={query}>
        {(d) => (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3">
              {(['opening', 'closing'] as const).map((k) => (
                <Card key={k} className="py-3"><p className="text-sm font-semibold">{t(`fiche.${k}`)}</p><p className="mt-2 text-[0.8125rem] text-muted">{t('nav.savings')}</p><Amount value={d[k].savings} currency="USD" className="font-semibold" /><p className="mt-1.5 text-[0.8125rem] text-muted">{t('fiche.owed')}</p><Amount value={d[k].outstanding} currency="USD" className="font-semibold" /></Card>
              ))}
            </div>
            {d.items.length === 0 ? <Empty icon={ReceiptText} title={t('operation.noMatch')} /> : (
              <>
                <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface md:hidden">
                  {d.items.map((r) => (
                    <li key={r.id}>
                      <button type="button" onClick={() => setOpen(r.id)} className="w-full px-4 py-3.5 text-left hover:bg-sunken/60">
                        <span className="flex items-baseline justify-between gap-3"><span className={cx('min-w-0 font-medium', r.status === 'REVERSED' && 'text-muted line-through')}>{name(r)}</span><Amount value={r.amount} currency="USD" className="shrink-0 font-semibold" /></span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[0.8125rem] text-muted">{r.on ? formatDay(r.on) : t('fiche.unknownDate')} · {r.reference} <OriginBadge origin={r.origin} /></span>
                        <span className="mt-1.5 grid grid-cols-2 gap-3 text-[0.8125rem]"><span className="text-muted">{t('nav.savings')} <Amount value={r.savings} currency="USD" className="font-medium text-ink" /></span><span className="text-right text-muted">{t('fiche.owed')} <Amount value={r.outstanding} currency="USD" className="font-medium text-ink" /></span></span>
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="hidden overflow-x-auto rounded-3xl border border-line bg-surface md:block">
                  <table className="w-full text-[0.9375rem]">
                    <thead><tr className="border-b border-line text-left text-[0.8125rem] text-muted">
                      {[t('operation.date'), t('operation.title'), t('operation.reference')].map((h) => <th key={h} scope="col" className="px-4 py-3 font-medium">{h}</th>)}
                      {[t('operation.amount'), t('nav.savings'), t('fiche.owed')].map((h) => <th key={h} scope="col" className="px-4 py-3 text-right font-medium">{h}</th>)}
                    </tr></thead>
                    <tbody className="divide-y divide-line">
                      {d.items.map((r) => (
                        <tr key={r.id} className={cx('hover:bg-sunken/50', r.status === 'REVERSED' && 'text-muted')}>
                          <td className="px-4 py-3 whitespace-nowrap">{r.on ? formatDay(r.on) : t('fiche.unknownDate')}</td>
                          <td className="px-4 py-3"><span className={cx('font-medium', r.status === 'REVERSED' && 'line-through')}>{name(r)}</span>{r.loan && r.type !== 'CONTRIBUTION' && <span className="block text-[0.8125rem] text-muted">{r.loan.reference}</span>}<OriginBadge origin={r.origin} /></td>
                          <td className="px-4 py-3 whitespace-nowrap"><button type="button" className="font-medium text-brand hover:underline" onClick={() => setOpen(r.id)}>{r.reference}</button></td>
                          <td className="px-4 py-3 text-right font-semibold whitespace-nowrap">{r.type === 'INTEREST' || r.of === 'INTEREST' ? <Amount value={r.amount} currency="USD" /> : <>{signed(change(r))}<Amount value={change(r)} currency="USD" /></>}</td>
                          <td className="px-4 py-3 text-right"><Amount value={r.savings} currency="USD" /></td><td className="px-4 py-3 text-right"><Amount value={r.outstanding} currency="USD" /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pager page={d.page} total={d.total} limit={d.limit} onChange={setPage} />
              </>
            )}
          </div>
        )}
      </Loaded>
      {open && detail.data?.id === open && <OperationSheet op={detail.data} onClose={() => setOpen(null)} />}
    </Section>
  )
}
