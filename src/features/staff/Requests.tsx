import { Inbox } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RequestCard } from '../../components/financial'
import { MoneyFlow, ReasonSheet } from '../../components/MoneyFlow'
import { Button, Empty, ErrorNote, Loaded, PageTitle, Pager } from '../../components/ui'
import { useApi } from '../../lib/api'
import type { Page, PaymentRequest } from '../../lib/types'
import { useAction } from '../../lib/useAction'

export function Requests() {
  const { t } = useTranslation()
  const [page, setPage] = useState(1)
  const query = useApi<Page<PaymentRequest>>('/collect/requests', { page })
  const [open, setOpen] = useState<{ request: PaymentRequest; action: 'accept' | 'reject' } | null>(null)
  const { run, busy, error, clear } = useAction()
  const r = open?.request
  const close = () => {
    setOpen(null)
    clear()
  }
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title={t('request.queue')} />
      <p className="-mt-3 mb-5 text-[0.9375rem] text-muted">{t('request.queueHint')}</p>
      <Loaded query={query}>
        {({ items, total, limit }) => items.length === 0 ? <Empty icon={Inbox} title={t('request.empty')} hint={t('request.emptyHint')} /> : (
          <>
          <ul className="space-y-3">
            {items.map((x) => (
              <RequestCard key={x.id} request={x} actions={
                <div className="flex w-full gap-3"><Button variant="secondary" onClick={() => setOpen({ request: x, action: 'reject' })}>{t('request.reject')}</Button><Button className="flex-1" onClick={() => setOpen({ request: x, action: 'accept' })}>{t('request.accept')}</Button></div>
              } />
            ))}
          </ul>
          <Pager page={page} total={total} limit={limit} onChange={setPage} />
          </>
        )}
      </Loaded>
      {r && open.action === 'accept' && (
        <MoneyFlow title={t(`operation.${r.kind}`)} amount={r.amount} currency={r.currency}
          rows={[r.partner && [t('operation.partner'), `${r.partner.fullName}, ${r.partner.reference}`], [t('method.label'), t(`method.${r.method}`)], r.externalRef ? [t('operation.externalRef'), r.externalRef] : null]}
          note={t('request.queueHint')} confirm={t('request.accept')} done={t('pay.done')} url={`/collect/requests/${r.id}/confirm`} body={{}} onClose={close} />
      )}
      {r && open.action === 'reject' && (
        <ReasonSheet title={t('request.rejectTitle')} confirm={t('request.reject')} busy={busy} error={error ? <ErrorNote error={error} /> : null} onClose={close}
          onSubmit={(reason) => void run('post', `/collect/requests/${r.id}/reject`, { reason }, t('request.rejected')).then((ok) => ok && close())} />
      )}
    </div>
  )
}
