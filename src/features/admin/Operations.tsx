import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ReasonSheet } from '../../components/MoneyFlow'
import { Operations } from '../../components/Operations'
import { Button, ButtonLink, ErrorNote, PageTitle } from '../../components/ui'
import type { Operation } from '../../lib/types'
import { useAction } from '../../lib/useAction'

export function AdminOperations() {
  const { t } = useTranslation()
  const [target, setTarget] = useState<Operation | null>(null)
  const { run, busy, error, clear } = useAction()
  const close = () => {
    setTarget(null)
    clear()
  }
  return (
    <>
      <PageTitle title={t('nav.activity')} />
      <Operations staff withReference url="/admin/operations" types={['CONTRIBUTION', 'REPAYMENT', 'DISBURSEMENT', 'INTEREST', 'OPENING_CASH', 'COMPANY_PAYOUT', 'CASH_SURPLUS', 'CASH_SHORTAGE', 'REVERSAL']}
        footer={(op, hide) => op.recordId ? <ButtonLink variant="secondary" className="w-full" to={`/history/${op.recordId}`}>{t('history.openRecord')}</ButtonLink>
          : op.status === 'POSTED' && ['CONTRIBUTION', 'REPAYMENT', 'DISBURSEMENT', 'COMPANY_PAYOUT'].includes(op.type)
          ? <Button variant="danger" className="w-full" onClick={() => { hide(); setTarget(op) }}>{t('ops.reverse')}</Button> : null} />
      {target && (
        <ReasonSheet title={t('ops.reverseTitle', { reference: target.reference })} hint={t(target.type === 'DISBURSEMENT' ? 'ops.reversePayoutHint' : 'ops.reverseHint')} confirm={t('ops.reverse')} busy={busy} error={error ? <ErrorNote error={error} /> : null} onClose={close}
          onSubmit={(reason) => void run('post', `/admin/operations/${target.id}/reverse`, { reason }, t('ops.reversed')).then((ok) => ok && close())} />
      )}
    </>
  )
}
