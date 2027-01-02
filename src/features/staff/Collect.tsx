import { ChevronRight, CircleAlert, Clock, HandCoins, History, PiggyBank, ScanLine, Search, Undo2, UsersRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { LoanRow } from '../../components/financial'
import { StaffConfirmations } from '../../components/Confirmations'
import { Scanner } from '../../components/Scanner'
import { Badge, Button, Card, Empty, Input, Loaded, PageTitle, Pager, Section, Segmented, Skeleton } from '../../components/ui'
import { LatestNews } from '../announcements/LatestNews'
import { CashCard } from '../cash/CashCard'
import { StaffNextDate } from '../agenda/shared'
import { useApi } from '../../lib/api'
import { cx } from '../../lib/cx'
import { formatMoney, isZero } from '../../lib/format'
import type { Currency, Loan, Money, NextForStaff, Page, PartnerRow } from '../../lib/types'

interface Today { count: number; paidOutCount: number; totals: ({ currency: Currency; total: Money; paidOut: Money } & Record<'CASH' | 'MOBILE_MONEY' | 'BANK', Money>)[] }

interface Desk {
  counts: Record<'contributions' | 'repayments' | 'toPayOut' | 'dueSoon' | 'overdue' | 'history', number>
  toPayOut: Loan[]; dueSoon: Loan[]; overdue: Loan[]
}

/** What is waiting for the admin, each with the way to deal with it. */
function DeskTiles({ counts }: { counts: Desk['counts'] }) {
  const { t } = useTranslation()
  const tiles = [
    ['contributions', '/requests', PiggyBank], ['repayments', '/requests', Undo2], ['toPayOut', '/loans?status=OPEN', HandCoins], ['dueSoon', '/loans?status=ACTIVE', Clock], ['overdue', '/loans?status=LATE', CircleAlert], ['history', '/history', History],
  ] as const
  return (
    <ul className="mb-7 grid grid-cols-2 gap-3 md:grid-cols-3">
      {tiles.map(([key, to, Icon]) => {
        const some = counts[key] > 0
        return (
          <li key={key}>
            <Link to={to} className={cx('flex h-full items-center gap-2.5 rounded-3xl border p-3 transition hover:border-brand/40', some ? (key === 'overdue' ? 'border-danger/40 bg-danger-tint' : 'border-line bg-surface shadow-card') : 'border-line bg-surface/60')}>
              <span className={cx('grid size-9 shrink-0 place-items-center rounded-xl', some ? (key === 'overdue' ? 'text-danger' : 'bg-tint text-brand') : 'bg-sunken text-muted')}><Icon className="size-5" aria-hidden /></span>
              <span className="min-w-0"><span className={cx('block text-xl leading-tight font-bold', some && key === 'overdue' && 'text-danger')}>{counts[key]}</span><span className="block text-[0.8125rem] leading-tight text-muted">{t(`desk.${key}`)}</span></span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export function Collect() {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const [search, setSearch] = useState('')
  const [debt, setDebt] = useState<'all' | 'debt'>('all')
  const [page, setPage] = useState(1)
  const [scanning, setScanning] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(text.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [text])

  const today = useApi<Today>('/collect/today')
  const desk = useApi<Desk>('/collect/dashboard')
  const next = useApi<{ next: NextForStaff | null }>('/agenda/next')
  const partners = useApi<Page<PartnerRow>>('/collect/partners', { page, ...(search ? { search } : {}), ...(debt === 'debt' ? { debt: '1' } : {}) })
  const followed = [['toPayOut', desk.data?.toPayOut], ['overdue', desk.data?.overdue], ['dueSoon', desk.data?.dueSoon]] as const
  return (
    <>
      <PageTitle title={t('collect.title')} />
      <div className="mb-5 grid items-start gap-5 lg:grid-cols-2">{next.data?.next && <StaffNextDate next={next.data.next} />}<CashCard /></div>
      <Loaded query={desk} skeleton={<Skeleton className="mb-7 h-40" />}>{(d) => <DeskTiles counts={d.counts} />}</Loaded>
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
        <div className="space-y-3 lg:order-2">
          <StaffConfirmations />
          {today.data && (
            <Card>
              <div className="flex items-baseline justify-between gap-3"><p className="text-sm text-muted">{t('collect.today')}</p><p className="text-sm whitespace-nowrap text-muted">{t('collect.count', { count: today.data.count })}</p></div>
              {today.data.totals.map((x) => (
                <div key={x.currency} className="mt-2">
                  <p className="money text-2xl font-bold tracking-tight">{formatMoney(x.total, x.currency)}</p>
                  {(['CASH', 'MOBILE_MONEY', 'BANK'] as const).filter((m) => !isZero(x[m]) && x[m] !== x.total).map((m) => <p key={m} className="flex justify-between text-sm text-muted"><span>{t(`method.${m}`)}</span><span className="money">{formatMoney(x[m], x.currency)}</span></p>)}
                  <p className="mt-3 flex justify-between border-t border-line pt-3 text-sm"><span className="text-muted">{t('collect.paidOut')} ({today.data!.paidOutCount})</span><span className="money font-semibold">{formatMoney(x.paidOut, x.currency)}</span></p>
                </div>
              ))}
              <Link to="/activity" className="mt-3 inline-block py-1 text-sm font-semibold text-brand hover:underline">{t('collect.myHistory')}</Link>
            </Card>
          )}
          <LatestNews className="pt-3" />
          {followed.map(([key, items]) => items && items.length > 0 && (
            <Section key={key} title={t(`desk.${key}`)} className="pt-3"><div className="space-y-3">{items.map((l) => <LoanRow key={l.id} loan={l} to={`/loans/${l.id}`} />)}</div></Section>
          ))}
        </div>
        <div className="min-w-0">
          <div className="flex items-end gap-3">
            <div className="relative min-w-0 flex-1">
              <Input label={t('common.search')} type="search" placeholder={t('collect.searchHint')} className="pl-11" value={text} onChange={(e) => setText(e.target.value)} />
              <Search className="pointer-events-none absolute bottom-3.5 left-4 size-5 text-muted" aria-hidden />
            </div>
            <Button icon={ScanLine} className="px-4" aria-label={t('collect.scan')} onClick={() => setScanning(true)}><span className="hidden sm:inline">{t('collect.scan')}</span></Button>
          </div>
          <div className="mt-4 mb-4"><Segmented showLabel={false} label={t('collect.onlyDebt')} value={debt} onChange={(v) => { setDebt(v); setPage(1) }} options={[{ value: 'all', label: t('collect.everyone') }, { value: 'debt', label: t('collect.onlyDebt') }]} /></div>
          <Loaded query={partners} skeleton={<Skeleton className="h-80" />}>
            {(d) => d.items.length === 0 ? <Empty icon={UsersRound} title={t('collect.none')} hint={t('collect.noneHint')} /> : (
              <>
                <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
                  {d.items.map((p) => (
                    <li key={p.id}>
                      <Link to={`/collect/${p.id}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-sunken/60 focus-visible:-outline-offset-2">
                        <span className="min-w-0 flex-1"><span className="block truncate font-medium">{p.fullName}</span><span className="block truncate text-[0.8125rem] text-muted">{p.reference}{p.phone ? ` · ${p.phone}` : ''}</span></span>
                        <span className="shrink-0 text-right">
                          {p.debts.length ? p.debts.map((x) => <span key={x.currency} className="money block font-semibold">{formatMoney(x.amount, x.currency)}</span>) : <span className="text-sm text-muted">{t('collect.noDebt')}</span>}
                          {p.overdue && <Badge tone="danger">{t('loan.overdue')}</Badge>}
                        </span>
                        <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
                <Pager page={d.page} total={d.total} limit={d.limit} onChange={setPage} />
              </>
            )}
          </Loaded>
        </div>
      </div>
      {scanning && <Scanner onClose={() => setScanning(false)} />}
    </>
  )
}
