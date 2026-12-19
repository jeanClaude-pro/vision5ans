import { ArrowDownRight, ArrowUpRight, FileSpreadsheet, FileText } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button, Card, Input, Loaded, PageTitle, Rows, Section, Segmented, Select } from '../../components/ui'
import { cx } from '../../lib/cx'
import { download, useApi } from '../../lib/api'
import { errorText } from '../../lib/errors'
import { formatDay, formatMoney, isZero, localDay } from '../../lib/format'
import type { Currency, Method, Money } from '../../lib/types'
import { TrendCharts, type Point } from './Overview'

type Key = 'contributions' | 'repayments' | 'principalRepaid' | 'disbursements' | 'interestCharged' | 'groupInterest' | 'companyInterest' | 'companyPayouts' | 'reversals' | 'cashMovement'
type Totals = Record<Key, Money> & { contributionCount: number; repaymentCount: number; disbursementCount: number; reversalCount: number; received: { method: Method; amount: Money }[] }
interface ReportData extends Totals {
  from: string; to: string; unit: 'day' | 'week' | 'month'; newPartners: number; series: Point[]
  previous: Totals & { from: string; to: string }
  change: Record<'contributions' | 'repayments' | 'disbursements' | 'companyInterest' | 'groupInterest', number | null>
}

const RANGES = ['today', 'week', 'month', 'lastMonth', 'quarter', 'year', 'custom'] as const
type Range = (typeof RANGES)[number]
function daysOf(range: Exclude<Range, 'custom'>): [string, string] {
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth()
  const from = {
    today: now, week: new Date(y, m, now.getDate() - ((now.getDay() + 6) % 7)), month: new Date(y, m, 1), lastMonth: new Date(y, m - 1, 1), quarter: new Date(y, m - (m % 3), 1), year: new Date(y, 0, 1),
  }[range]
  return [localDay(from), range === 'lastMonth' ? localDay(new Date(y, m, 0)) : localDay(now)]
}

export function Reports() {
  const { t } = useTranslation()
  const [currency, setCurrency] = useState<Currency>('USD')
  const [range, setRange] = useState<Range>('month')
  const [[from, to], setDays] = useState(() => daysOf('month'))
  const [busy, setBusy] = useState<'pdf' | 'csv' | null>(null)
  const params = { currency, from, to }
  const valid = Boolean(from && to && from <= to)
  const query = useApi<ReportData>(valid ? '/admin/reports' : null, params)
  const choose = (r: Range) => {
    setRange(r)
    if (r !== 'custom') setDays(daysOf(r))
  }
  const save = async (kind: 'pdf' | 'csv') => {
    setBusy(kind)
    try {
      await download(kind === 'pdf' ? '/admin/reports/report.pdf' : '/admin/reports/operations.csv', `Vision-${currency}-${from}-${to}.${kind}`, params)
    } catch (error) {
      toast.error(errorText(error))
    } finally {
      setBusy(null)
    }
  }
  return (
    <>
      <PageTitle title={t('nav.reports')} action={<div className="w-36"><Segmented showLabel={false} label={t('common.currency')} value={currency} onChange={setCurrency} options={[{ value: 'USD', label: 'USD' }, { value: 'CDF', label: 'CDF' }]} /></div>} />
      <div className="mb-7 grid gap-3 sm:grid-cols-3">
        <Select label={t('report.period')} value={range} onChange={(e) => choose(e.target.value as Range)}>{RANGES.map((r) => <option key={r} value={r}>{t(`report.${r}`)}</option>)}</Select>
        {range === 'custom' && <><Input label={t('common.from')} type="date" max={to} value={from} onChange={(e) => setDays([e.target.value, to])} /><Input label={t('common.to')} type="date" min={from} max={localDay()} value={to} onChange={(e) => setDays([from, e.target.value])} /></>}
      </div>
      <Loaded query={query}>
        {(r) => {
          const m = (v: Money) => <span className="money">{formatMoney(v, currency)}</span>
          const movements = r.contributionCount + r.repaymentCount + r.disbursementCount
          return (
            <div className="space-y-9">
              <div>
                <p className="mb-3 text-sm text-muted">{formatDay(r.from)} – {formatDay(r.to)}. {t('report.compared', { from: formatDay(r.previous.from), to: formatDay(r.previous.to) })}</p>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Figure title={t('overview.contributed')} value={formatMoney(r.contributions, currency)} count={r.contributionCount} change={r.change.contributions} />
                  <Figure title={t('overview.repaid')} value={formatMoney(r.repayments, currency)} count={r.repaymentCount} change={r.change.repayments} />
                  <Figure title={t('overview.lent')} value={formatMoney(r.disbursements, currency)} count={r.disbursementCount} change={r.change.disbursements} neutral />
                </div>
              </div>
              <div className="grid gap-x-8 gap-y-9 lg:grid-cols-2">
                <Section title={t('report.cash')} hint={t('report.cashHint')}>
                  <Card className="py-2"><Rows rows={[
                    [t('overview.contributed'), m(r.contributions)], [t('overview.repaid'), m(r.repayments)], [t('overview.lent'), <>− {m(r.disbursements)}</>],
                    !isZero(r.companyPayouts) && [t('operation.COMPANY_PAYOUT'), <>− {m(r.companyPayouts)}</>],
                    [t('report.movement'), <b key="b">{m(r.cashMovement)}</b>],
                  ]} /></Card>
                </Section>
                <Section title={t('report.interest')} hint={t('report.interestHint')}>
                  <Card className="py-2"><Rows rows={[
                    [t('overview.interestCharged'), m(r.interestCharged)], [t('overview.groupInterest'), m(r.groupInterest)], [t('overview.companyCollected'), m(r.companyInterest)],
                  ]} /></Card>
                </Section>
                <Section title={t('report.received')}>
                  <Card className="py-2"><Rows rows={r.received.map((x) => [t(`method.${x.method}`), m(x.amount)])} /></Card>
                </Section>
                <Section title={t('report.others')}>
                  <Card className="py-2"><Rows rows={[[t('overview.newPartners'), r.newPartners], [t('report.reversals'), <>{r.reversalCount} · {m(r.reversals)}</>]]} /></Card>
                </Section>
              </div>
              {movements + r.newPartners > 0 && <TrendCharts series={r.series} currency={currency} unit={r.unit} />}
              <div className="flex flex-col gap-3 sm:flex-row">
                <Button variant="secondary" icon={FileText} busy={busy === 'pdf'} disabled={Boolean(busy)} onClick={() => void save('pdf')}>{t('report.pdf')}</Button>
                <Button variant="secondary" icon={FileSpreadsheet} busy={busy === 'csv'} disabled={Boolean(busy)} onClick={() => void save('csv')}>{t('report.csv')}</Button>
              </div>
              <p className="text-sm text-muted">{t('report.note')}</p>
            </div>
          )
        }}
      </Loaded>
    </>
  )
}

/** The change is only shown when the previous period had something to compare with. */
function Figure({ title, value, count, change, neutral }: { title: string; value: string; count: number; change: number | null; neutral?: boolean }) {
  const { t, i18n } = useTranslation()
  const Icon = (change ?? 0) < 0 ? ArrowDownRight : ArrowUpRight
  return (
    <Card>
      <p className="text-sm text-muted">{title}</p>
      <p className="money mt-1 text-2xl font-bold tracking-tight">{value}</p>
      <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted">
        {t('report.count', { count })}
        {change === null ? <span>· {t('report.noCompare')}</span> : <span className={cx('flex items-center font-medium', !neutral && change !== 0 && (change < 0 ? 'text-danger' : 'text-positive'))}>{change !== 0 && <Icon className="size-4" aria-hidden />}{Math.abs(change).toLocaleString(i18n.language)} %</span>}
      </p>
    </Card>
  )
}
