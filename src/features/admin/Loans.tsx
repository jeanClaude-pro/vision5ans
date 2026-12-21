import { HandCoins } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { LoanRow } from '../../components/financial'
import { LoanBody } from '../../components/Loan'
import { StaffChallenge } from '../../components/Confirmations'
import { MoneyFlow, ReasonSheet } from '../../components/MoneyFlow'
import { Button, Card, Empty, ErrorNote, Input, Loaded, More, PageTitle, Rows, Section, Segmented, Select, Sheet } from '../../components/ui'
import { useApi, useHistory } from '../../lib/api'
import { formatMoney, formatRate } from '../../lib/format'
import type { Loan, LoanStatus, Method, Money, Slice } from '../../lib/types'
import { useAction } from '../../lib/useAction'
import { useMe } from '../../stores/session'

/** Admins decide on loans and pay them out (/collect/loans); the superadmin follows them (/admin/loans). */
const useDesk = () => {
  const { user } = useMe()
  return { base: user.role === 'ADMIN' ? '/collect/loans' : '/admin/loans', decides: user.role === 'ADMIN', boss: user.role === 'SUPERADMIN' }
}

const STATUSES: LoanStatus[] = ['SUBMITTED', 'APPROVED', 'ACTIVE', 'REPAID', 'REJECTED', 'CANCELLED']

export function AdminLoans() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const { base, decides } = useDesk()
  const status = params.get('status') ?? (decides ? 'OPEN' : 'ACTIVE')
  const todo = useApi<Slice<Loan>>(base, { status: 'OPEN', limit: 50 })
  const query = useHistory<Loan>(base, { limit: 24, ...(status === 'ALL' ? {} : { status }) })
  const grid = (items: Loan[]) => <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{items.map((l) => <LoanRow key={l.id} loan={l} to={`/loans/${l.id}`} />)}</div>
  return (
    <>
      <PageTitle title={t('nav.loans')} />
      {!decides && <p className="mb-6 text-[0.9375rem] text-muted">{t('review.followOnly')}</p>}
      {todo.data && todo.data.items.length > 0 && <Section title={t('overview.todo')} className="mb-9">{grid(todo.data.items)}</Section>}
      <div className="mb-5 max-w-xs">
        <Select label={t('common.status')} value={status} onChange={(e) => setParams({ status: e.target.value }, { replace: true })}>
          <option value="ALL">{t('common.all')}</option>
          <option value="LATE">{t('loan.overdue')}</option>
          {STATUSES.map((s) => <option key={s} value={s}>{t(`loan.${s}`)}</option>)}
        </Select>
      </div>
      <Loaded query={query}>{(items) => (items.length === 0 ? <Empty icon={HandCoins} title={t('loan.none')} /> : <>{grid(items)}<More query={query} /></>)}</Loaded>
    </>
  )
}

export function AdminLoan() {
  const { t } = useTranslation()
  const { id } = useParams()
  const { base, decides, boss } = useDesk()
  // The superadmin sees savings and the till; an admin sees neither, and the server checks the rules.
  const query = useApi<Loan & { available?: Money; savings?: Money; own?: boolean }>(`${base}/${id}`)
  const [sheet, setSheet] = useState<'approve' | 'reject' | 'cancel' | 'method' | 'disburse' | 'phone' | null>(null)
  const [method, setMethod] = useState<Method>('CASH')
  const [ref, setRef] = useState('')
  const { run, busy, error, clear } = useAction()
  const close = () => {
    setSheet(null)
    clear()
  }
  return (
    <div className="mx-auto max-w-2xl">
      <Loaded query={query}>
        {(loan) => {
          const open = (loan.status === 'SUBMITTED' || loan.status === 'APPROVED') && decides && !loan.own
          const figures = loan.available && loan.savings ? [[t('review.partnerSavings'), formatMoney(loan.savings, loan.currency)], [t('review.available'), formatMoney(loan.available, loan.currency)]] as [string, string][] : []
          const who: [string, string] = [t('operation.partner'), `${loan.partner!.fullName}, ${loan.partner!.reference}`]
          return (
            <>
              <PageTitle title={loan.partner!.fullName} back="/loans" />
              {loan.own && (loan.status === 'SUBMITTED' || loan.status === 'APPROVED') && <p role="status" className="mb-5 rounded-2xl bg-notice-tint px-4 py-3 text-sm font-medium text-notice">{t('review.own')}</p>}
              {figures.length > 0 && <Card className="mb-5"><Rows className="-my-3" rows={figures} /></Card>}
              {open && (
                <Card className="mb-5">
                  <div className="flex gap-3">
                    <Button variant="secondary" onClick={() => setSheet(loan.status === 'SUBMITTED' ? 'reject' : 'cancel')}>{t(loan.status === 'SUBMITTED' ? 'review.reject' : 'review.withdraw')}</Button>
                    <Button className="flex-1" onClick={() => setSheet(loan.status === 'SUBMITTED' ? 'approve' : 'method')}>{t(loan.status === 'SUBMITTED' ? 'review.approve' : 'review.disburse')}</Button>
                  </div>
                </Card>
              )}
              <LoanBody loan={loan} />
              {boss && <p className="mt-6 text-center"><Link to={`/people/${loan.partner!.id}`} className="inline-block py-3 font-semibold text-brand hover:underline">{loan.partner!.fullName}</Link></p>}

              {sheet === 'approve' && (
                <MoneyFlow title={t('review.approve')} amount={loan.amount} currency={loan.currency} rows={[who, [t('loan.term'), t('loan.months', { count: loan.termMonths })], [t('loan.rate'), loan.rateBps ? formatRate(loan.rateBps) : '–']]}
                  note={t('review.approveNote')} confirm={t('review.approve')} done={t('review.approved')} url={`${base}/${loan.id}/approve`} body={{}} onClose={close} />
              )}
              {sheet === 'method' && (
                <Sheet title={t('review.disburse')} onClose={close}>
                  <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); setSheet('disburse') }}>
                    <Segmented label={t('method.label')} value={method} onChange={setMethod} options={(['CASH', 'MOBILE_MONEY', 'BANK'] as const).map((m) => ({ value: m, label: t(`method.${m}`) }))} />
                    {method !== 'CASH' && <Input label={t('pay.ref')} hint={t('pay.refHint')} value={ref} maxLength={60} onChange={(e) => setRef(e.target.value)} />}
                    <Button type="submit" className="w-full" disabled={method !== 'CASH' && ref.trim().length < 3}>{t('common.continue')}</Button>
                    <Button type="button" variant="secondary" className="w-full" disabled={method !== 'CASH' && ref.trim().length < 3} onClick={() => setSheet('phone')}>{t('confirm.payout')}</Button>
                  </form>
                </Sheet>
              )}
              {sheet === 'disburse' && (
                <MoneyFlow title={t('review.disburse')} amount={loan.amount} currency={loan.currency} rows={[who, [t('method.label'), t(`method.${method}`)], method !== 'CASH' && [t('operation.externalRef'), ref.toUpperCase()]]}
                  note={t('review.disburseNote')} confirm={t('review.disburse')} done={t('review.disbursed')} url={`${base}/${loan.id}/disburse`} body={{ method, ...(method !== 'CASH' ? { externalRef: ref.trim() } : {}) }} onBack={() => setSheet('method')} onClose={close} />
              )}
              {sheet === 'phone' && (
                <StaffChallenge partnerId={loan.partner!.id} onBack={() => setSheet('method')} onClose={close}
                  body={{ kind: 'DISBURSEMENT', currency: loan.currency, loanId: loan.id, method, ...(method !== 'CASH' ? { externalRef: ref.trim() } : {}) }}
                  summary={{ name: loan.partner!.fullName, amount: loan.amount, currency: loan.currency, rows: [who, [t('loan.title'), loan.reference], [t('method.label'), t(`method.${method}`)], method !== 'CASH' && [t('operation.externalRef'), ref.toUpperCase()]] }} />
              )}
              {(sheet === 'reject' || sheet === 'cancel') && (
                <ReasonSheet title={t(sheet === 'reject' ? 'review.rejectTitle' : 'review.withdrawTitle')} confirm={t(sheet === 'reject' ? 'review.reject' : 'review.withdraw')} busy={busy} error={error ? <ErrorNote error={error} /> : null} onClose={close}
                  onSubmit={(reason) => void run('post', `${base}/${loan.id}/${sheet}`, { reason }, t('review.done')).then((ok) => ok && close())} />
              )}
            </>
          )
        }}
      </Loaded>
    </div>
  )
}
