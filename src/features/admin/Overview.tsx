import { CalendarDays, Check, ChevronRight, HandCoins, History, SlidersHorizontal, UserPlus, type LucideIcon } from 'lucide-react'
import { lazy, Suspense, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { LoanBadge, LoanRow } from '../../components/financial'
import { MoneyFlow } from '../../components/MoneyFlow'
import { Button, Card, Empty, Input, Loaded, PageTitle, Rows, Section, SectionLink, Segmented, Sheet, Skeleton } from '../../components/ui'
import { CashCard } from '../cash/CashCard'
import { StaffNextDate } from '../agenda/shared'
import { useApi } from '../../lib/api'
import { formatDateTime, formatMoney, isZero, parseAmount } from '../../lib/format'
import type { Currency, Loan, LoanStage, LoanStatus, Method, Money, NextForStaff, Person } from '../../lib/types'

const MonthChart = lazy(() => import('../../components/Charts'))

type Figures = Record<
  'cash' | 'reserved' | 'available' | 'savings' | 'loansOutstanding' | 'interestOutstanding' | 'groupAssets' | 'interestCharged' | 'interestCollected' | 'groupInterestCollected'
  | 'companyCollected' | 'companyOutstanding' | 'companyHeld' | 'groupEarnings' | 'historicalEarnings' | 'openingDifference' | 'cashDifference' | 'principalRecovered' | 'totalContributed' | 'totalRepaid' | 'totalLent' | 'latePrincipal', Money>
interface OverviewData {
  currencies: (Figures & { currency: Currency; cashByMethod: Record<Method, Money>; lateLoans: number; latePercent: number | null; loansByStatus: { status: LoanStatus; count: number; amount: Money }[] })[]
  partners: Record<'active' | 'pending' | 'invited' | 'suspended' | 'total', number>
  loansToDecide: number; loansToPayOut: number; requestsWaiting: number; historyWaiting: number; accountsToHandle: number; overdueLoans: Loan[]; policyReady: boolean
}
export type Point = { at: string; partners: number } & Record<'contributions' | 'repayments' | 'disbursements' | 'groupInterest' | 'companyInterest', Money>

/** The next date, or the way to set one. */
function NextDate() {
  const { t } = useTranslation()
  const { data } = useApi<{ next: NextForStaff | null }>('/agenda/next')
  if (!data) return null
  return data.next ? <StaffNextDate next={data.next} className="mb-7" /> : <Link to="/dates" className="mb-7 flex min-h-14 items-center gap-3 rounded-2xl border border-dashed border-line px-4 font-medium text-brand hover:bg-tint"><CalendarDays className="size-5 shrink-0" aria-hidden /><span className="flex-1">{t('agenda.setFirst')}</span><ChevronRight className="size-5" aria-hidden /></Link>
}

export function Overview() {
  const { t, i18n } = useTranslation()
  const [currency, setCurrency] = useState<Currency>('USD')
  const [payout, setPayout] = useState(false)
  const query = useApi<OverviewData>('/admin/overview')
  return (
    <>
      {/* Francs only appear while old records in francs exist: an archive to read, nothing more. */}
      <PageTitle title={t('overview.title')} action={(query.data?.currencies.length ?? 1) > 1 && <div className="w-36"><Segmented showLabel={false} label={t('common.currency')} value={currency} onChange={setCurrency} options={query.data!.currencies.map((c) => ({ value: c.currency, label: c.currency }))} /></div>} />
      {currency !== 'USD' && <p className="-mt-3 mb-6 rounded-2xl bg-notice-tint px-4 py-3 text-sm text-notice">{t('fiche.archiveHint')}</p>}
      <div className="grid items-start gap-x-5 lg:grid-cols-2"><NextDate /><CashCard className="mb-7" /></div>
      <div className="space-y-9">
        <Loaded query={query}>
          {(d) => {
            const c = d.currencies.find((x) => x.currency === currency)!
            const m = (v: Money) => <span className="money">{formatMoney(v, currency)}</span>
            const todo = d.loansToDecide + d.historyWaiting + d.accountsToHandle > 0 || !d.policyReady
            return (
              <div className="space-y-9">
                <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
                  <div className="rounded-[1.75rem] bg-emerald-deep p-6 text-white shadow-card">
                    <p className="text-[0.9375rem] text-white/80">{t('overview.available')}</p>
                    <p className="money mt-1 text-[2.5rem] leading-tight font-bold tracking-tight">{formatMoney(c.available, currency)}</p>
                    <p className="mt-1 text-sm text-white/80">{t('overview.availableHint')}</p>
                    <div className="mt-5 grid grid-cols-2 gap-4 border-t border-white/15 pt-4">
                      <div><p className="text-sm text-white/80">{t('overview.savings')}</p><p className="mt-0.5 text-lg font-semibold">{m(c.savings)}</p></div>
                      <div><p className="text-sm text-white/80">{t('overview.loans')}</p><p className="mt-0.5 text-lg font-semibold">{m(c.loansOutstanding)}</p></div>
                    </div>
                  </div>
                  <Card className="p-2">
                    <p className="px-3 pt-3 pb-1 font-semibold">{t('overview.todo')}</p>
                    {!d.policyReady && <Todo to="/policy" icon={SlidersHorizontal} text={t('overview.policyMissing')} />}
                    {d.accountsToHandle > 0 && <Todo to="/people?status=PENDING" icon={UserPlus} text={t('overview.todoAccounts', { count: d.accountsToHandle })} />}
                    {d.loansToDecide > 0 && <Todo to="/loans" icon={HandCoins} text={t('overview.todoLoans', { count: d.loansToDecide })} />}
                    {d.historyWaiting > 0 && <Todo to="/history" icon={History} text={t('overview.todoHistory', { count: d.historyWaiting })} />}
                    {!todo && <p className="flex items-center gap-2 px-3 py-4 text-muted"><Check className="size-5 text-positive" aria-hidden />{t('overview.nothingToDo')}</p>}
                    {d.loansToPayOut + d.requestsWaiting > 0 && <p className="border-t border-line px-3 py-3 text-sm text-muted">{t('overview.atCounter')} : {[d.loansToPayOut > 0 && t('overview.counterLoans', { count: d.loansToPayOut }), d.requestsWaiting > 0 && t('collect.toConfirm', { count: d.requestsWaiting })].filter(Boolean).join(', ')}</p>}
                  </Card>
                </div>

                <div className="grid gap-x-8 gap-y-9 lg:grid-cols-2">
                  <Section title={t('overview.where')}>
                    <Card className="py-2"><Rows rows={[
                      [t('overview.cash'), <b key="c">{m(c.cash)}</b>],
                      ...(['CASH', 'MOBILE_MONEY', 'BANK'] as const).filter((x) => !isZero(c.cashByMethod[x]) && c.cashByMethod[x] !== c.cash).map((x): [string, ReactNode] => [t(`method.${x}`), m(c.cashByMethod[x])]),
                      [t('overview.reserved'), m(c.reserved)], [t('overview.companyHeld'), m(c.companyHeld)], [t('overview.available'), <b key="a">{m(c.available)}</b>],
                    ]} /></Card>
                  </Section>
                  <Section title={t('overview.balance')} hint={t('overview.balanceHint')}>
                    <Card className="py-2"><Rows rows={[
                      [t('overview.cash'), m(c.cash)], [t('overview.loans'), m(c.loansOutstanding)], !isZero(c.interestOutstanding) && [t('overview.interestDue'), m(c.interestOutstanding)],
                      !isZero(c.openingDifference) && [t('overview.openingDifference'), m(c.openingDifference)],
                      [t('overview.savings'), <b key="s">{m(c.savings)}</b>], [t('overview.groupEarnings'), m(c.groupEarnings)], [t('overview.companyToPay'), m(c.companyHeld)],
                      !isZero(c.cashDifference) && [t('cash.corrections'), m(c.cashDifference)],
                      !isZero(c.historicalEarnings) && [t('overview.historicalEarnings'), m(c.historicalEarnings)],
                    ]} /></Card>
                  </Section>
                  <Section title={t('overview.sinceStart')}>
                    <Card className="py-2"><Rows rows={[
                      [t('overview.contributed'), m(c.totalContributed)], [t('overview.lent'), m(c.totalLent)], [t('overview.recovered'), m(c.principalRecovered)],
                      [t('overview.interestCollected'), m(c.interestCollected)], [t('overview.interestDue'), m(c.interestOutstanding)],
                    ]} /></Card>
                  </Section>
                  <Section title={t('overview.company')} hint={t('overview.companyHint')}>
                    <Card className="py-2">
                      <Rows rows={[
                        [t('overview.groupInterest'), m(c.groupInterestCollected)], [t('overview.companyCollected'), m(c.companyCollected)],
                        [t('overview.companyHeld'), <b key="h">{m(c.companyHeld)}</b>], [t('overview.companyOutstanding'), m(c.companyOutstanding)],
                      ]} />
                      {!isZero(c.companyHeld) && <Button variant="secondary" className="my-2 w-full" onClick={() => setPayout(true)}>{t('overview.payCompany')}</Button>}
                    </Card>
                  </Section>
                  <Section title={t('overview.late')} action={c.lateLoans > 0 && <SectionLink to="/loans?status=LATE">{t('common.seeAll')}</SectionLink>}>
                    {c.lateLoans > 0 && <p className="mb-3 text-[0.9375rem]">{t('overview.lateText', { count: c.lateLoans, amount: formatMoney(c.latePrincipal, currency), percent: (c.latePercent ?? 0).toLocaleString(i18n.language) })}</p>}
                    {d.overdueLoans.length ? <div className="space-y-3">{d.overdueLoans.filter((l) => l.currency === currency).slice(0, 3).map((l) => <LoanRow key={l.id} loan={l} to={`/loans/${l.id}`} />)}</div> : <Empty icon={Check} title={t('overview.noLate')} />}
                  </Section>
                  <Section title={t('overview.people')} action={<SectionLink to="/people">{t('common.seeAll')}</SectionLink>}>
                    <Card className="py-2"><Rows rows={(['active', 'pending', 'invited', 'suspended'] as const).filter((k) => k === 'active' || d.partners[k] > 0).map((k) => [t(`overview.${k}`), d.partners[k]])} /></Card>
                  </Section>
                  <Section title={t('overview.byStatus')} action={<SectionLink to="/loans">{t('common.seeAll')}</SectionLink>}>
                    {c.loansByStatus.length ? (
                      <ul className="divide-y divide-line rounded-3xl border border-line bg-surface px-5 py-2">
                        {c.loansByStatus.map((l) => <li key={l.status} className="flex items-center justify-between gap-3 py-2.5"><LoanBadge loan={{ stage: ({ SUBMITTED: 'PENDING', APPROVED: 'AWAITING_PAYOUT' } as Partial<Record<LoanStatus, LoanStage>>)[l.status] ?? (l.status as LoanStage) }} /><span className="text-right"><span className="font-semibold">{l.count}</span> <span className="text-sm text-muted">· {m(l.amount)}</span></span></li>)}
                      </ul>
                    ) : <Empty icon={HandCoins} title={t('loan.none')} />}
                  </Section>
                </div>
                {payout && <CompanyPayout held={c.companyHeld} cash={c.cashByMethod} currency={currency} onClose={() => setPayout(false)} />}
              </div>
            )
          }}
        </Loaded>
        <div><p className="mb-5 text-sm text-muted">{t('overview.sixMonths')}</p><Trends currency={currency} /></div>
        <Activity />
      </div>
    </>
  )
}

/** Loaded apart: adding up six months takes longer than reading today's balances. */
function Trends({ currency }: { currency: Currency }) {
  const query = useApi<{ series: Point[] }>('/admin/trends', { currency })
  return (
    <Loaded query={query} skeleton={<div className="grid gap-8 lg:grid-cols-2"><Skeleton className="h-72" /><Skeleton className="h-72" /></div>}>
      {({ series }) => <TrendCharts series={series} currency={currency} unit="month" />}
    </Loaded>
  )
}
export function TrendCharts({ series, currency, unit }: { series: Point[]; currency: Currency; unit: 'day' | 'week' | 'month' }) {
  const { t } = useTranslation()
  const chart = (title: string, lines: { key: string; label: string; color: string }[], money = true) => (
    <Section title={title}><Card><Suspense fallback={<Skeleton className="h-52" />}><MonthChart data={series} unit={unit} {...(money ? { currency } : {})} label={title} series={lines} /></Suspense></Card></Section>
  )
  return (
    <div className="grid gap-x-8 gap-y-9 lg:grid-cols-2">
      {chart(t('overview.flow'), [{ key: 'contributions', label: t('operation.CONTRIBUTION'), color: 'var(--color-emerald-bright)' }, { key: 'repayments', label: t('operation.REPAYMENT'), color: 'var(--brand)' }, { key: 'disbursements', label: t('overview.out'), color: 'var(--muted)' }])}
      {chart(t('overview.interestFlow'), [{ key: 'groupInterest', label: t('overview.group'), color: 'var(--color-emerald-bright)' }, { key: 'companyInterest', label: t('overview.companyShort'), color: 'var(--color-gold)' }])}
      {chart(t('overview.newPartners'), [{ key: 'partners', label: t('overview.newPartners'), color: 'var(--color-emerald-bright)' }], false)}
    </div>
  )
}

const ALERTS = ['ACCOUNT_LOCKED', 'REFRESH_TOKEN_REUSED', 'OPERATION_FAILED']
function Activity() {
  const { t } = useTranslation()
  const query = useApi<{ items: { id: string; action: string; actor: Person | null; reference: string | null; createdAt: string }[] }>('/admin/activity')
  return (
    <Section title={t('overview.activity')} action={<SectionLink to="/control">{t('common.seeAll')}</SectionLink>}>
      <Loaded query={query} skeleton={<Skeleton className="h-64" />}>
        {({ items }) => items.length === 0 ? <Empty icon={Check} title={t('operation.empty')} /> : (
          <ul className="divide-y divide-line rounded-3xl border border-line bg-surface px-4">
            {items.map((e) => (
              <li key={e.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-3 text-[0.9375rem]">
                <span className="min-w-0"><span className={ALERTS.includes(e.action) ? 'font-medium text-danger' : 'font-medium'}>{t(`audit.${e.action}` as 'audit.LOGIN')}</span>{e.reference && <span className="text-muted"> · {e.reference}</span>}</span>
                <span className="text-[0.8125rem] text-muted">{e.actor?.fullName ?? t('control.system')} · {formatDateTime(e.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </Section>
  )
}

const Todo = ({ to, icon: Icon, text }: { to: string; icon: LucideIcon; text: string }) => (
  <Link to={to} className="flex min-h-13 items-center gap-3 rounded-2xl px-3 hover:bg-sunken">
    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-notice-tint text-notice"><Icon className="size-4.5" aria-hidden /></span>
    <span className="flex-1 py-2 text-[0.9375rem] leading-snug">{text}</span><ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
  </Link>
)

function CompanyPayout({ held, cash, currency, onClose }: { held: Money; cash: Record<Method, Money>; currency: Currency; onClose: () => void }) {
  const { t } = useTranslation()
  const methods = (['CASH', 'MOBILE_MONEY', 'BANK'] as const).filter((m) => !isZero(cash[m]))
  const [text, setText] = useState(held)
  const [method, setMethod] = useState<Method>(methods[0] ?? 'CASH')
  const [review, setReview] = useState(false)
  const amount = parseAmount(text, currency)
  if (review && amount) {
    return <MoneyFlow title={t('overview.payCompany')} amount={amount} currency={currency} rows={[[t('method.label'), t(`method.${method}`)]]} confirm={t('common.confirm')} done={t('pay.done')} url="/admin/company-payouts" body={{ currency, amount, method }} onBack={() => setReview(false)} onClose={onClose} />
  }
  return (
    <Sheet title={t('overview.payCompany')} onClose={onClose}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); setReview(true) }}>
        <Input label={`${t('pay.amount')} (${currency})`} hint={`${t('overview.companyHeld')} : ${formatMoney(held, currency)}`} inputMode="decimal" className="money h-16 text-3xl font-bold" value={text} onChange={(e) => setText(e.target.value)} error={amount ? undefined : t('pay.badAmount')} />
        {methods.length > 1 && <Segmented label={t('method.label')} value={method} onChange={setMethod} options={methods.map((m) => ({ value: m, label: t(`method.${m}`) }))} />}
        <Button type="submit" className="w-full" disabled={!amount}>{t('common.continue')}</Button>
      </form>
    </Sheet>
  )
}
