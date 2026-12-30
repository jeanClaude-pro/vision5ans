import { FileText, Inbox, Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Amount, RequestCard } from '../../components/financial'
import { PaymentSheet } from '../../components/MoneyFlow'
import { ExportFiche } from '../../components/ExportFiche'
import { Operations } from '../../components/Operations'
import { Button, Card, Empty, ErrorNote, Explain, Loaded, PageTitle, Pager, Rows, Section, SectionLink, Skeleton } from '../../components/ui'
import { useApi } from '../../lib/api'
import { formatDay, isZero } from '../../lib/format'
import type { Contributions, Currency, Page, PaymentRequest } from '../../lib/types'
import { useAction } from '../../lib/useAction'
import { usePersonalPath } from '../../lib/workspace'
import { useMe } from '../../stores/session'
import { PeriodGoal, PeriodList } from './ContributionPeriods'

export function Savings() {
  const { t } = useTranslation()
  const [sheet, setSheet] = useState<'ANNOUNCE' | 'STATEMENT' | null>(null)
  const { user } = useMe()
  const personal = usePersonalPath()
  const currency: Currency = 'USD'
  const summary = useApi<Contributions>('/partner/contributions')
  const [requestPage, setRequestPage] = useState(1)
  const requests = useApi<Page<PaymentRequest>>('/partner/requests', { page: requestPage, limit: 10 })
  const { run, busy, error } = useAction()
  return (
    <>
      <PageTitle title={t('savings.title')} action={<SectionLink to={personal('/fiche')}>{t('fiche.mine')}</SectionLink>} />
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
      {sheet === 'STATEMENT' && <ExportFiche member="me" reference={user.reference} onClose={() => setSheet(null)} />}
    </>
  )
}
