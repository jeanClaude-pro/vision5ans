import { FileText, HandCoins, Phone, Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router-dom'
import { OperationList } from '../../components/financial'
import { LoanBody } from '../../components/Loan'
import { StaffChallenge } from '../../components/Confirmations'
import { PaymentSheet } from '../../components/MoneyFlow'
import { Button, ButtonLink, Card, Loaded, PageTitle, Section } from '../../components/ui'
import { useApi } from '../../lib/api'
import { formatMoney } from '../../lib/format'
import type { Loan, Operation, PartnerRow } from '../../lib/types'

export function PartnerAccount() {
  const { t } = useTranslation()
  const { id } = useParams()
  const [sheet, setSheet] = useState<'CONTRIBUTION' | 'REPAYMENT' | null>(null)
  const query = useApi<PartnerRow & { loans: Loan[]; operations: Operation[] }>(`/collect/partners/${id}`)
  return (
    <Loaded query={query}>
      {(p) => (
        <>
          <PageTitle title={p.fullName} back="/" />
          <div className="grid gap-x-8 gap-y-7 lg:grid-cols-2">
            <div className="min-w-0 space-y-7">
              <Card>
                <p className="text-sm text-muted">{t('collect.owes')}</p>
                {p.debts.length ? p.debts.map((d) => <p key={d.currency} className="money text-4xl font-bold tracking-tight">{formatMoney(d.amount, d.currency)}</p>) : <p className="text-2xl font-bold tracking-tight">{t('collect.noDebt')}</p>}
                <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">{p.reference}{p.phone && <a href={`tel:${p.phone}`} className="flex items-center gap-1.5 font-medium text-brand"><Phone className="size-4" aria-hidden />{p.phone}</a>}</p>
                {p.status === 'SUSPENDED' ? <p className="mt-4 rounded-2xl bg-danger-tint px-4 py-3 text-sm font-medium text-danger">{t('collect.suspended')}</p> : (
                  <div className="mt-5 flex flex-col gap-3">
                    {p.loans.length > 0 && <Button icon={HandCoins} onClick={() => setSheet('REPAYMENT')}>{t('collect.receiveRepayment')}</Button>}
                    {p.role !== 'ADMIN' && <Button variant={p.loans.length ? 'secondary' : 'primary'} icon={Plus} onClick={() => setSheet('CONTRIBUTION')}>{t('collect.receiveContribution')}</Button>}
                  </div>
                )}
                {p.role === 'ADMIN' && <p className="mt-4 rounded-2xl bg-notice-tint px-4 py-3 text-sm text-notice">{t('error.ADMIN_NOT_MEMBER')}</p>}
                <ButtonLink variant="secondary" icon={FileText} className="mt-3 w-full" to={`/fiche/${p.id}`}>{t('fiche.open')}</ButtonLink>
              </Card>
              {p.operations.length > 0 && <Section title={t('home.recent')}><OperationList staff items={p.operations.map((o) => ({ ...o, partner: null }))} /></Section>}
            </div>
            <div className="min-w-0 space-y-7">{p.loans.map((l) => <LoanBody key={l.id} loan={{ ...l, partner: p }} />)}</div>
          </div>
          {sheet && (
            <PaymentSheet kind={sheet} loans={sheet === 'REPAYMENT' ? p.loans : []} partner={p} title={sheet === 'REPAYMENT' ? t('collect.receiveRepayment') : t('collect.receiveContribution')} onClose={() => setSheet(null)}
              alternative={{ label: t('confirm.start'), render: (body, summary, back) => <StaffChallenge partnerId={p.id} body={body} summary={{ ...summary, name: p.fullName }} onBack={back} onClose={() => setSheet(null)} /> }} />
          )}
        </>
      )}
    </Loaded>
  )
}
