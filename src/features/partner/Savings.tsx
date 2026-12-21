import { FileText, Inbox, Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Amount, RequestCard } from '../../components/financial'
import { PaymentSheet } from '../../components/MoneyFlow'
import { Operations } from '../../components/Operations'
import { Button, Card, Empty, ErrorNote, Explain, Input, Loaded, PageTitle, Pager, Rows, Section, Segmented, Sheet, Skeleton } from '../../components/ui'
import { download, useApi } from '../../lib/api'
import { errorText } from '../../lib/errors'
import { formatDay, isZero, localDay } from '../../lib/format'
import type { Contributions, Currency, Page, PaymentRequest } from '../../lib/types'
import { useAction } from '../../lib/useAction'
import { PeriodGoal, PeriodList } from './ContributionPeriods'

export function Savings() {
  const { t } = useTranslation()
  const [sheet, setSheet] = useState<'ANNOUNCE' | 'STATEMENT' | null>(null)
  const [currency, setCurrency] = useState<Currency>('USD')
  const summary = useApi<Contributions>('/partner/contributions', { currency })
  const [requestPage, setRequestPage] = useState(1)
  const requests = useApi<Page<PaymentRequest>>('/partner/requests', { page: requestPage, limit: 10 })
  const { run, busy, error } = useAction()
  return (
    <>
      <PageTitle title={t('savings.title')} action={<div className="w-36"><Segmented showLabel={false} label={t('common.currency')} value={currency} onChange={setCurrency} options={[{ value: 'USD', label: 'USD' }, { value: 'CDF', label: 'CDF' }]} /></div>} />
      <div className="grid gap-x-8 gap-y-7 lg:grid-cols-2">
        <div className="min-w-0 space-y-7">
          <Loaded query={summary} skeleton={<Skeleton className="h-64" />}>
            {(c) => (
              <div className="space-y-4">
                <Card className="pb-2">
                  <p className="text-sm text-muted">{t('savings.total')}</p>
                  <Amount value={c.total} currency={currency} className="mt-1 block text-4xl font-bold tracking-tight" />
                  <Rows className="mt-3" rows={[
                    [t('savings.year'), <Amount key="y" value={c.year} currency={currency} />],
                    !isZero(c.pending) && [t('savings.pending'), <Amount key="p" value={c.pending} currency={currency} className="text-notice" />],
                    [t('savings.payments'), c.count],
                    c.lastAt ? [t('savings.last'), formatDay(c.lastAt)] : null,
                  ]} />
                </Card>
                <PeriodGoal data={c} />
              </div>
            )}
          </Loaded>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button icon={Plus} className="flex-1" onClick={() => setSheet('ANNOUNCE')}>{t('savings.announce')}</Button>
            <Button variant="secondary" icon={FileText} className="flex-1" onClick={() => setSheet('STATEMENT')}>{t('savings.statement')}</Button>
          </div>
          <Section title={t('savings.requests')}>
            {error ? <div className="mb-3"><ErrorNote error={error} /></div> : null}
            <Loaded query={requests}>
              {({ items, total, limit }) => items.length === 0 ? <Empty icon={Inbox} title={t('savings.noRequests')} /> : (
                <>
                <ul className="space-y-3">
                  {items.map((r) => (
                    <RequestCard key={r.id} request={r} actions={r.status === 'PENDING' ? (
                      <><span className="text-sm font-medium text-notice">{t('request.PENDING')}</span><Button variant="quiet" className="-my-2 -mr-2" busy={busy} onClick={() => void run('post', `/partner/requests/${r.id}/cancel`)}>{t('common.cancel')}</Button></>
                    ) : undefined} />
                  ))}
                </ul>
                <Pager page={requestPage} total={total} limit={limit} onChange={setRequestPage} />
                </>
              )}
            </Loaded>
          </Section>
        </div>
        <div className="min-w-0 space-y-7">
          {summary.data && summary.data.count > 0 && <Section title={t(`savings.periods${summary.data.frequency === 'WEEKLY' ? 'WEEKLY' : 'MONTHLY'}`)}><PeriodList data={summary.data} /></Section>}
          <Section title={t('savings.understand')}><Explain topics={['savings', 'where', 'pending', 'failed']} /></Section>
        </div>
      </div>
      <Section title={t('savings.history')} className="mt-9"><Operations url="/partner/contributions/history" types={['CONTRIBUTION']} /></Section>
      {sheet === 'ANNOUNCE' && <PaymentSheet kind="CONTRIBUTION" title={t('request.titleContribution')} onClose={() => setSheet(null)} />}
      {sheet === 'STATEMENT' && <StatementSheet onClose={() => setSheet(null)} />}
    </>
  )
}

function StatementSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const today = localDay()
  const [currency, setCurrency] = useState<Currency>('USD')
  const [from, setFrom] = useState(`${today.slice(0, 4)}-01-01`)
  const [to, setTo] = useState(today)
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    setBusy(true)
    try {
      await download('/partner/statement.pdf', `Vision-${currency}-${from}-${to}.pdf`, { currency, from, to })
      onClose()
    } catch (error) {
      toast.error(errorText(error))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Sheet title={t('savings.statement')} onClose={onClose}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <p className="text-sm text-muted">{t('savings.statementHint')}</p>
        <Segmented label={t('common.currency')} value={currency} onChange={setCurrency} options={[{ value: 'USD', label: 'USD' }, { value: 'CDF', label: 'CDF' }]} />
        <div className="grid grid-cols-2 gap-3">
          <Input label={t('common.from')} type="date" required max={to} value={from} onChange={(e) => setFrom(e.target.value)} />
          <Input label={t('common.to')} type="date" required min={from} max={today} value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <Button type="submit" className="w-full" busy={busy}>{t('common.download')}</Button>
      </form>
    </Sheet>
  )
}
