import { CalendarDays, CircleAlert, CircleCheck, HandCoins } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams, useSearchParams } from 'react-router-dom'
import { LoanRow } from '../../components/financial'
import { LoanBody } from '../../components/Loan'
import { ApproveDates, ChangeDates } from '../agenda/LoanDates'
import { StaffChallenge } from '../../components/Confirmations'
import { MoneyFlow, ReasonSheet } from '../../components/MoneyFlow'
import { Button, Card, Empty, ErrorNote, Input, Loaded, More, PageTitle, Rows, Section, SectionLink, Segmented, Select, Sheet } from '../../components/ui'
import { ApiError, useApi, useHistory } from '../../lib/api'
import { cx } from '../../lib/cx'
import { errorText } from '../../lib/errors'
import { formatDay, formatMoney, formatRate, isZero } from '../../lib/format'
import type { Fiche, Loan, LoanStatus, Method, Money, Slice } from '../../lib/types'
import { useAction } from '../../lib/useAction'
import { useMe } from '../../stores/session'

/** A superadmin decides (/admin/loans); an admin hands the approved money over (/collect/loans). */
const useDesk = () => {
  const { user } = useMe()
  const decides = user.role === 'SUPERADMIN'
  return { base: decides ? '/admin/loans' : '/collect/loans', decides }
}

const STATUSES: LoanStatus[] = ['SUBMITTED', 'APPROVED', 'ACTIVE', 'REPAID', 'REJECTED', 'CANCELLED']

export function AdminLoans() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const { base, decides } = useDesk()
  const status = params.get('status') ?? 'ACTIVE'
  const todo = useApi<Slice<Loan>>(base, { status: 'OPEN', limit: 50 })
  const query = useHistory<Loan>(base, { limit: 24, ...(status === 'ALL' ? {} : { status }) })
  const grid = (items: Loan[]) => <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{items.map((l) => <LoanRow key={l.id} loan={l} to={`/loans/${l.id}`} />)}</div>
  return (
    <>
      <PageTitle title={t('nav.loans')} />
      <p className="-mt-3 mb-6 text-[0.9375rem] text-muted">{t(decides ? 'review.bossRole' : 'review.adminRole')}</p>
      {todo.data && todo.data.items.length > 0 && <Section title={t(decides ? 'overview.todo' : 'desk.toPayOut')} className="mb-9">{grid(todo.data.items)}</Section>}
      <div className="mb-5 max-w-xs">
        <Select label={t('common.status')} value={status} onChange={(e) => setParams({ status: e.target.value }, { replace: true })}>
          <option value="ALL">{t('common.all')}</option>
          <option value="OPEN">{t(decides ? 'overview.todo' : 'desk.toPayOut')}</option>
          <option value="LATE">{t('loan.overdue')}</option>
          {STATUSES.map((s) => <option key={s} value={s}>{t(`loan.${s}`)}</option>)}
        </Select>
      </div>
      <Loaded query={query}>{(items) => (items.length === 0 ? <Empty icon={HandCoins} title={t('loan.none')} /> : <>{grid(items)}<More query={query} /></>)}</Loaded>
    </>
  )
}

const METHODS: Method[] = ['CASH', 'MOBILE_MONEY', 'BANK']
type Detail = Loan & { own?: boolean; available?: Money; savings?: Money; record?: Fiche; eligibility?: { ok: boolean; code?: string; details?: Record<string, unknown> } }

export function AdminLoan() {
  const { t } = useTranslation()
  const { id } = useParams()
  const { base, decides } = useDesk()
  const query = useApi<Detail>(`${base}/${id}`)
  const [sheet, setSheet] = useState<'approve' | 'reject' | 'cancel' | 'payout' | 'dates' | null>(null)
  /** The three dates, chosen before the loan is accepted. */
  const [dates, setDates] = useState<{ id: string; day: string }[] | null>(null)
  const { run, busy, error, clear } = useAction()
  const close = () => {
    setSheet(null)
    setDates(null)
    clear()
  }
  return (
    <div className="mx-auto max-w-2xl">
      <Loaded query={query}>
        {(loan) => {
          const waiting = loan.status === 'SUBMITTED' || loan.status === 'APPROVED'
          const who: [string, string] = [t('operation.partner'), `${loan.partner!.fullName}, ${loan.partner!.reference}`]
          const money = (v: Money) => formatMoney(v, loan.currency)
          return (
            <>
              <PageTitle title={loan.partner!.fullName} back="/loans" action={<SectionLink to={`/fiche/${loan.partner!.id}`}>{t('fiche.short')}</SectionLink>} />
              {loan.own && waiting && <Note>{t('review.own')}</Note>}
              {!loan.own && decides && loan.status === 'APPROVED' && <Note>{t('review.waitingPayout')}</Note>}
              {!loan.own && !decides && loan.status === 'SUBMITTED' && <Note>{t('review.waitingDecision')}</Note>}
              {decides && waiting && !loan.own && (
                <div className="mb-5 flex gap-3">
                  <Button variant="secondary" onClick={() => setSheet(loan.status === 'SUBMITTED' ? 'reject' : 'cancel')}>{t(loan.status === 'SUBMITTED' ? 'review.reject' : 'review.withdraw')}</Button>
                  {loan.status === 'SUBMITTED' && <Button className="flex-1" disabled={!loan.eligibility?.ok} onClick={() => setSheet('approve')}>{t('review.approve')}</Button>}
                </div>
              )}
              {decides && !loan.own && (loan.status === 'APPROVED' || loan.status === 'ACTIVE') && ['UPFRONT', 'HISTORICAL'].includes(loan.interestRule ?? '') && (
                <Button variant={loan.parts ? 'secondary' : 'primary'} icon={CalendarDays} className="mb-5 w-full" onClick={() => setSheet('dates')}>{t(loan.parts ? 'parts.change' : 'parts.set')}</Button>
              )}
              {decides && loan.status === 'SUBMITTED' && <Assessment loan={loan} />}
              {!decides && loan.status === 'APPROVED' && !loan.own && (
                <Card className="mb-5">
                  <p className="font-semibold">{t('payout.title')}</p>
                  <Rows className="mt-1" rows={[[t('payout.interestToPay'), <b key="i">{money(loan.interestTotal)}</b>], [t('payout.toHandOver'), <b key="a">{money(loan.amount)}</b>]]} />
                  <Button className="mt-3 w-full" icon={HandCoins} onClick={() => setSheet('payout')}>{t('review.disburse')}</Button>
                </Card>
              )}
              <LoanBody loan={loan} />

              {sheet === 'dates' && <ChangeDates loan={loan} onClose={close} />}
              {sheet === 'approve' && !dates && <ApproveDates loan={loan} onNext={setDates} onClose={close} />}
              {sheet === 'approve' && dates && (
                <MoneyFlow title={t('review.approve')} amount={loan.amount} currency={loan.currency}
                  rows={[who, [t('loan.term'), t('loan.months', { count: loan.termMonths ?? 0 })], [t('loan.interestTotal'), `${money(loan.interestTotal)} (${formatRate(loan.rateBps ?? 0)})`], [t('loan.total'), money(loan.amount)], [t('parts.dates'), <span key="d">{dates.map((d) => <span key={d.id} className="block">{formatDay(d.day)}</span>)}</span>]]}
                  onBack={() => setDates(null)} note={t('review.approveNote')} confirm={t('review.approve')} done={t('review.approved')} url={`${base}/${loan.id}/approve`} body={{ dates: dates.map((d) => d.id) }} onClose={close} />
              )}
              {sheet === 'payout' && <PayoutSheet loan={loan} who={who} url={`${base}/${loan.id}/disburse`} onClose={close} />}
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
const Note = ({ children }: { children: ReactNode }) => <p role="status" className="mb-5 rounded-2xl bg-notice-tint px-4 py-3 text-sm font-medium text-notice">{children}</p>

/** What a superadmin needs to decide: what the rules answer, the till, and how this person saved and repaid. */
function Assessment({ loan }: { loan: Detail }) {
  const { t } = useTranslation()
  const money = (v: Money) => formatMoney(v, loan.currency)
  const r = loan.record
  const e = loan.eligibility
  return (
    <Card className="mb-5">
      {e && <p className={cx('flex items-start gap-2 text-[0.9375rem] font-semibold', e.ok ? 'text-positive' : 'text-danger')} role="status">
        {e.ok ? <CircleCheck className="mt-0.5 size-5 shrink-0" aria-hidden /> : <CircleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />}{e.ok ? t('review.eligible') : errorText(new ApiError(e.code ?? 'unknown', e.details))}
      </p>}
      <Rows className="mt-2" rows={[
        loan.available !== undefined && [t('review.available'), money(loan.available)],
        r ? [t('review.partnerSavings'), money(r.savings)] : null,
        r ? [t('fiche.contributed'), <>{money(r.contributed)}<span className="block text-[0.8125rem] font-normal text-muted">{t('fiche.payments', { count: r.contributionCount })}</span></>] : null,
        r ? [t('review.pastLoans'), t('review.pastLoansValue', { count: r.loanCount, repaid: r.repaidLoans })] : null,
        r ? [t('fiche.outstanding'), money(r.outstanding)] : null,
        r ? [t('loan.stage.OVERDUE'), <span key="o" className={r.overdueLoans ? 'text-danger' : undefined}>{r.overdueLoans}</span>] : null,
        r?.lastRepayment ? [t('fiche.lastRepayment'), `${money(r.lastRepayment.amount)}, ${formatDay(r.lastRepayment.on)}`] : null,
      ]} />
    </Card>
  )
}

/** Identity, interest, then the money. The three are confirmed together and recorded together, or not at all. */
function PayoutSheet({ loan, who, url, onClose }: { loan: Loan; who: [string, string]; url: string; onClose: () => void }) {
  const { t } = useTranslation()
  const [step, setStep] = useState<'form' | 'review' | 'phone'>('form')
  const [method, setMethod] = useState<Method>('CASH')
  const [ref, setRef] = useState('')
  const [interestMethod, setInterestMethod] = useState<Method>('CASH')
  const [interestRef, setInterestRef] = useState('')
  const [known, setKnown] = useState(false)
  const [paid, setPaid] = useState(false)
  const money = (v: Money) => formatMoney(v, loan.currency)
  const free = isZero(loan.interestTotal)
  const complete = (method === 'CASH' || ref.trim().length >= 3) && (interestMethod === 'CASH' || interestRef.trim().length >= 3)
  const how = { method, interestMethod, ...(method !== 'CASH' ? { externalRef: ref.trim() } : {}), ...(interestMethod !== 'CASH' ? { interestRef: interestRef.trim() } : {}) }
  const rows: ([string, ReactNode] | null | false)[] = [
    who, [t('loan.title'), loan.reference],
    [t('payout.interestReceived'), <b key="i">{money(loan.interestTotal)}</b>], [t('payout.interestBy'), interestMethod === 'CASH' ? t('method.CASH') : `${t(`method.${interestMethod}`)}, ${interestRef.toUpperCase()}`],
    [t('payout.paidBy'), method === 'CASH' ? t('method.CASH') : `${t(`method.${method}`)}, ${ref.toUpperCase()}`],
  ]
  if (step === 'review') {
    return <MoneyFlow title={t('review.disburse')} amount={loan.amount} currency={loan.currency} rows={rows} note={t('review.disburseNote')} confirm={t('review.disburse')} done={t('review.disbursed')} url={url}
      body={{ ...how, interestReceived: true, identityChecked: true }} onBack={() => setStep('form')} onClose={onClose} />
  }
  if (step === 'phone') {
    return <StaffChallenge partnerId={loan.partner!.id} onBack={() => setStep('form')} onClose={onClose} body={{ kind: 'DISBURSEMENT', currency: loan.currency, loanId: loan.id, ...how }}
      summary={{ name: loan.partner!.fullName, amount: loan.amount, currency: loan.currency, rows: rows as [string, string][] }} />
  }
  const options = METHODS.map((m) => ({ value: m, label: t(`method.${m}`) }))
  return (
    <Sheet title={t('payout.title')} onClose={onClose}>
      <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); setStep('review') }}>
        <fieldset className="space-y-4">
          <legend className="flex w-full flex-wrap items-baseline justify-between gap-2 font-semibold"><span>1. {t('payout.step1')}</span><span className="money text-lg">{money(loan.interestTotal)}</span></legend>
          {!free && <Segmented label={t('payout.interestBy')} value={interestMethod} onChange={setInterestMethod} options={options} />}
          {interestMethod !== 'CASH' && <Input label={t('pay.ref')} hint={t('pay.refHint')} value={interestRef} maxLength={60} onChange={(e) => setInterestRef(e.target.value)} />}
          <Check checked={paid} onChange={setPaid}>{t('payout.interestConfirm', { amount: money(loan.interestTotal) })}</Check>
        </fieldset>
        <fieldset className="space-y-4 border-t border-line pt-5">
          <legend className="sr-only">{t('payout.step2')}</legend>
          <p className="flex flex-wrap items-baseline justify-between gap-2 font-semibold"><span>2. {t('payout.step2')}</span><span className="money text-lg">{money(loan.amount)}</span></p>
          <Segmented label={t('payout.paidBy')} value={method} onChange={setMethod} options={options} />
          {method !== 'CASH' && <Input label={t('pay.ref')} hint={t('pay.refHint')} value={ref} maxLength={60} onChange={(e) => setRef(e.target.value)} />}
          <Check checked={known} onChange={setKnown}>{t('payout.identity', { name: loan.partner!.fullName, reference: loan.partner!.reference })}</Check>
        </fieldset>
        <div className="space-y-3">
          <Button type="submit" className="w-full" disabled={!complete || !known || !paid}>{t('common.continue')}</Button>
          <Button variant="secondary" className="w-full" disabled={!complete} onClick={() => setStep('phone')}>{t('confirm.payout')}</Button>
        </div>
      </form>
    </Sheet>
  )
}
const Check = ({ checked, onChange, children }: { checked: boolean; onChange: (on: boolean) => void; children: ReactNode }) => (
  <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line px-4 py-3 text-[0.9375rem]">
    <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-brand" checked={checked} onChange={(e) => onChange(e.target.checked)} /><span>{children}</span>
  </label>
)
