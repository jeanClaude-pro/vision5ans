import { ChevronRight, Inbox, ScanLine, Search, UsersRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { StaffConfirmations } from '../../components/Confirmations'
import { Scanner } from '../../components/Scanner'
import { Badge, Button, Card, Empty, Input, Loaded, PageTitle, Pager, Segmented, Skeleton } from '../../components/ui'
import { useApi } from '../../lib/api'
import { formatMoney, isZero } from '../../lib/format'
import type { Currency, Money, Page, PartnerRow, PaymentRequest } from '../../lib/types'

interface Today { count: number; totals: ({ currency: Currency; total: Money } & Record<'CASH' | 'MOBILE_MONEY' | 'BANK', Money>)[] }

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
  // The badge counts every waiting payment, not only the first page.
  const requests = useApi<{ items: PaymentRequest[]; total: number }>('/collect/requests', { limit: 1 })
  const partners = useApi<Page<PartnerRow>>('/collect/partners', { page, ...(search ? { search } : {}), ...(debt === 'debt' ? { debt: '1' } : {}) })
  const waiting = requests.data?.total ?? 0
  return (
    <>
      <PageTitle title={t('collect.title')} />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
        <div className="space-y-3 lg:order-2">
          <StaffConfirmations />
          {waiting > 0 && (
            <Link to="/requests" className="flex min-h-14 items-center gap-3 rounded-2xl bg-notice-tint px-4 font-medium text-notice">
              <Inbox className="size-5" aria-hidden /><span className="flex-1">{t('collect.toConfirm', { count: waiting })}</span><ChevronRight className="size-5" aria-hidden />
            </Link>
          )}
          {today.data && (
            <Card>
              <div className="flex items-baseline justify-between gap-3"><p className="text-sm text-muted">{t('collect.today')}</p><p className="text-sm whitespace-nowrap text-muted">{t('collect.count', { count: today.data.count })}</p></div>
              {today.data.totals.filter((x) => x.currency === 'USD' || !isZero(x.total)).map((x) => (
                <div key={x.currency} className="mt-2">
                  <p className="money text-2xl font-bold tracking-tight">{formatMoney(x.total, x.currency)}</p>
                  {(['CASH', 'MOBILE_MONEY', 'BANK'] as const).filter((m) => !isZero(x[m]) && x[m] !== x.total).map((m) => <p key={m} className="flex justify-between text-sm text-muted"><span>{t(`method.${m}`)}</span><span className="money">{formatMoney(x[m], x.currency)}</span></p>)}
                </div>
              ))}
            </Card>
          )}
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
