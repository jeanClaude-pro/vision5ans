import { Clock, Eye, EyeOff, HandCoins, Plus, QrCode, Undo2, type LucideIcon } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Amount } from '../../components/financial'
import { MembershipCard } from '../../components/MembershipCard'
import { PaymentSheet } from '../../components/MoneyFlow'
import { Card, IconButton, Loaded, Section, SectionLink, Segmented, Sheet, Skeleton } from '../../components/ui'
import { useApi } from '../../lib/api'
import { cx } from '../../lib/cx'
import { formatShortDay, isZero } from '../../lib/format'
import type { Contributions, Currency, Loan, Money } from '../../lib/types'
import { useMe } from '../../stores/session'
import { useUi } from '../../stores/ui'
import { PeriodGoal } from './ContributionPeriods'
import { Timeline } from './Timeline'

const MonthChart = lazy(() => import('../../components/Charts'))

export interface Dashboard {
  currencies: { currency: Currency; savings: Money; debt: Money; principal: Money; interest: Money }[]
  nextPayment: Loan | null
  pendingRequests: number
}

/** Each block asks for its own data: a slow or failed one never holds back the others. */
export function PartnerHome() {
  const { t } = useTranslation()
  const { user } = useMe()
  const navigate = useNavigate()
  const { hidden, toggleHidden } = useUi()
  const [currency, setCurrency] = useState<Currency>('USD')
  const [sheet, setSheet] = useState<'CONTRIBUTION' | 'REPAYMENT' | 'CARD' | null>(null)
  const dashboard = useApi<Dashboard>('/partner/dashboard')
  const contributions = useApi<Contributions>('/partner/contributions', { currency })
  const loans = useApi<{ items: Loan[] }>('/partner/loans')
  const active = loans.data?.items.filter((l) => l.status === 'ACTIVE') ?? []

  const repay = () => (active.length ? setSheet('REPAYMENT') : toast(t('home.nothingToRepay')))
  return (
    <>
      <h1 className="mb-4 text-xl font-bold tracking-tight">{t('home.hello', { name: user.fullName.split(' ')[0] })}</h1>
      <div className="grid gap-x-8 gap-y-7 lg:grid-cols-[1.1fr_1fr]">
        <div className="min-w-0 space-y-6">
          <Loaded query={dashboard} skeleton={<Skeleton className="h-60 rounded-[1.75rem]" />}>
            {(d) => {
              const c = d.currencies.find((x) => x.currency === currency)!
              const other = d.currencies.some((x) => x.currency === 'CDF' && (!isZero(x.savings) || !isZero(x.debt)))
              return (
                <>
                  <div className="rounded-[1.75rem] bg-emerald-deep p-5 text-white shadow-card sm:p-6">
                    <div className="flex items-center justify-between">
                      <p className="text-[0.9375rem] text-white/80">{t('home.savings')}</p>
                      <IconButton className="-my-2 -mr-2 hover:bg-white/10" aria-pressed={hidden} label={hidden ? t('home.show') : t('home.hide')} icon={hidden ? EyeOff : Eye} onClick={toggleHidden} />
                    </div>
                    <Amount value={c.savings} currency={currency} className="mt-1 block text-[2.5rem] leading-tight font-bold tracking-tight" />
                    <p className="mt-1 text-sm text-white/80">{t('home.savingsHint')}</p>
                    <div className="mt-5 flex items-end justify-between gap-4 border-t border-white/15 pt-4">
                      <div>
                        <p className="text-sm text-white/80">{t('home.debt')}</p>
                        {isZero(c.debt) ? <p className="mt-0.5 font-semibold">{t('home.noDebt')}</p> : (
                          <><Amount value={c.debt} currency={currency} className="mt-0.5 block text-xl font-semibold" /><p className="mt-0.5 text-sm text-white/80">{t('operation.principal')} <Amount value={c.principal} currency={currency} /> + {t('operation.interest').toLowerCase()} <Amount value={c.interest} currency={currency} /></p></>
                        )}
                      </div>
                      <p className="text-sm font-medium text-gold">{user.reference}</p>
                    </div>
                  </div>
                  {(other || currency === 'CDF') && <div className="mt-6"><Segmented showLabel={false} label={t('common.currency')} value={currency} onChange={setCurrency} options={[{ value: 'USD', label: 'USD' }, { value: 'CDF', label: 'CDF' }]} /></div>}
                </>
              )
            }}
          </Loaded>

          <div className="grid grid-cols-4 gap-2">
            <Quick icon={Plus} label={t('home.contribute')} onClick={() => setSheet('CONTRIBUTION')} />
            <Quick icon={HandCoins} label={t('home.borrow')} onClick={() => void navigate('/loans/new')} />
            <Quick icon={Undo2} label={t('home.repay')} onClick={repay} />
            <Quick icon={QrCode} label={t('home.card')} onClick={() => setSheet('CARD')} />
          </div>

          {dashboard.data && dashboard.data.pendingRequests > 0 && (
            <Link to="/savings" className="flex min-h-12 items-center gap-3 rounded-2xl bg-notice-tint px-4 py-3 text-sm font-medium text-notice">
              <Clock className="size-5 shrink-0" aria-hidden />{t('home.pending', { count: dashboard.data.pendingRequests })}
            </Link>
          )}
          {dashboard.data?.nextPayment?.nextDueOn && <NextPayment loan={dashboard.data.nextPayment} />}
          <Loaded query={contributions} skeleton={<Skeleton className="h-28" />}>{(c) => <PeriodGoal data={c} />}</Loaded>
        </div>

        <div className="min-w-0 space-y-7">
          <Section title={t('home.recent')} action={<SectionLink to="/activity">{t('common.seeAll')}</SectionLink>}><Timeline limit={5} /></Section>
          {!hidden && contributions.data?.periods.some((p) => !isZero(p.amount)) && (
            <Section title={t('home.growth')}>
              <Card><Suspense fallback={<Skeleton className="h-52" />}>
                <MonthChart data={contributions.data.periods.slice(-6).map((p) => ({ at: p.start, amount: p.amount }))} unit={contributions.data.frequency === 'WEEKLY' ? 'week' : 'month'} currency={currency} label={t('home.growth')} series={[{ key: 'amount', label: t('operation.CONTRIBUTION'), color: 'var(--color-emerald-bright)' }]} />
              </Suspense></Card>
            </Section>
          )}
        </div>
      </div>
      {sheet === 'CONTRIBUTION' && <PaymentSheet kind="CONTRIBUTION" title={t('request.titleContribution')} onClose={() => setSheet(null)} />}
      {sheet === 'REPAYMENT' && <PaymentSheet kind="REPAYMENT" loans={active} title={t('request.titleRepayment')} onClose={() => setSheet(null)} />}
      {sheet === 'CARD' && <Sheet title={t('profile.card')} onClose={() => setSheet(null)}><MembershipCard /></Sheet>}
    </>
  )
}

function NextPayment({ loan }: { loan: Loan }) {
  const { t } = useTranslation()
  const date = formatShortDay(loan.nextDueOn!)
  return (
    <Link to={`/loans/${loan.id}`} className={cx('block rounded-3xl border p-5 transition active:scale-[0.99]', loan.overdue ? 'border-danger/40 bg-danger-tint' : 'border-line bg-surface shadow-card')}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-semibold">{t('loan.nextPayment')}</p>
        <p className={cx('text-sm', loan.overdue ? 'font-semibold text-danger' : 'text-muted')}>{loan.overdue ? t('loan.lateSince', { date }) : t('loan.dueOn', { date })}</p>
      </div>
      <Amount value={loan.nextAmount} currency={loan.currency} className="mt-1 block text-2xl font-bold tracking-tight" />
    </Link>
  )
}

const Quick = ({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) => (
  <button type="button" onClick={onClick} className="flex min-w-0 flex-col items-center gap-2 rounded-2xl py-2 text-[0.8125rem] font-medium transition hover:bg-sunken active:scale-95">
    <span className="grid size-13 place-items-center rounded-2xl bg-tint text-brand"><Icon className="size-6" aria-hidden /></span>
    <span className="max-w-full truncate">{label}</span>
  </button>
)
