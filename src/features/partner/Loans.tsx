import { HandCoins, Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router-dom'
import { LoanRow } from '../../components/financial'
import { LoanBody } from '../../components/Loan'
import { PaymentSheet } from '../../components/MoneyFlow'
import { Button, ButtonLink, Empty, ErrorNote, Loaded, PageTitle, Sheet } from '../../components/ui'
import { useApi } from '../../lib/api'
import { formatRate } from '../../lib/format'
import type { Loan, LoanPolicy, LoanRuleInfo } from '../../lib/types'
import { LoanRule } from './LoanRule'
import { useAction } from '../../lib/useAction'
import { usePersonalPath } from '../../lib/workspace'

export function PartnerLoans() {
  const { t } = useTranslation()
  const personal = usePersonalPath()
  const query = useApi<{ items: Loan[]; policy: LoanPolicy | null; rule: LoanRuleInfo | null; approverAvailable: boolean }>('/partner/loans')
  const ask = <ButtonLink to={personal('/loans/new')} icon={Plus}>{t('loan.ask')}</ButtonLink>
  return (
    <>
      <PageTitle title={t('loan.mine')} />
      <Loaded query={query}>
        {({ items, policy, rule, approverAvailable }) => (
          <div className="space-y-5">
            {rule && <LoanRule rule={rule} />}
            {!approverAvailable && items.some((l) => l.status === 'SUBMITTED' || l.status === 'APPROVED') && <p role="status" className="rounded-2xl bg-notice-tint px-4 py-3 text-sm font-medium text-notice">{t('loan.noApprover')}</p>}
            <p className="text-[0.9375rem] text-muted">{policy ? t('loan.limit', { count: policy.maxTermMonths, rate: formatRate(policy.rateBps) }) : t('loan.locked')}</p>
            {items.length > 0 && policy && ask}
            {items.length === 0
              ? <Empty icon={HandCoins} title={t('loan.empty')} hint={t('loan.emptyHint')} action={policy && ask} />
              : <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{items.map((l) => <LoanRow key={l.id} loan={l} to={personal(`/loans/${l.id}`)} />)}</div>}
          </div>
        )}
      </Loaded>
    </>
  )
}

export function PartnerLoan() {
  const personal = usePersonalPath()
  const { t } = useTranslation()
  const { id } = useParams()
  const query = useApi<Loan>(`/partner/loans/${id}`)
  const [sheet, setSheet] = useState<'REPAY' | 'CANCEL' | null>(null)
  const { run, busy, error } = useAction()
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title={t('loan.title')} back={personal('/loans')} />
      <Loaded query={query}>
        {(loan) => (
          <>
            <LoanBody loan={loan} />
            <div className="mt-6">
              {loan.status === 'ACTIVE' && <Button className="w-full" onClick={() => setSheet('REPAY')}>{t('home.repay')}</Button>}
              {loan.status === 'SUBMITTED' && <Button variant="danger" className="w-full" onClick={() => setSheet('CANCEL')}>{t('loan.cancelAsk')}</Button>}
            </div>
            {sheet === 'REPAY' && <PaymentSheet kind="REPAYMENT" loans={[loan]} title={t('request.titleRepayment')} onClose={() => setSheet(null)} />}
            {sheet === 'CANCEL' && (
              <Sheet title={t('loan.cancelTitle')} onClose={() => setSheet(null)} locked={busy}>
                {error ? <div className="mb-3"><ErrorNote error={error} /></div> : null}
                <Button variant="danger" className="w-full" busy={busy} onClick={() => void run('post', `/partner/loans/${loan.id}/cancel`).then((r) => r && setSheet(null))}>{t('loan.cancelAsk')}</Button>
              </Sheet>
            )}
          </>
        )}
      </Loaded>
    </div>
  )
}
