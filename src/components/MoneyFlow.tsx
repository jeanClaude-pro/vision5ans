import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { Check, CircleAlert, Loader2, WifiOff } from 'lucide-react'
import * as m from 'motion/react-m'
import { useState, type ReactNode } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { send } from '../lib/api'
import { errorText } from '../lib/errors'
import { formatMoney, isZero, parseAmount } from '../lib/format'
import type { Currency, Loan, Method, Money, Operation, RepaymentQuote } from '../lib/types'
import { useMoneyAction } from '../lib/useMoneyAction'
import { useOnline } from '../lib/useOnline'
import { useMe } from '../stores/session'
import { ReceiptButton } from './financial'
import { Button, ErrorNote, Input, Rows, Segmented, Select, Sheet } from './ui'

interface FlowProps {
  title: string
  amount: Money
  currency: Currency
  rows: ([string, ReactNode] | null | false)[]
  note?: ReactNode
  confirm: string
  done: string
  doneHint?: string
  url: string
  body: unknown
  onBack?: () => void
  onClose: () => void
  /** Runs instead of onClose once the operation is confirmed. */
  onFinished?: () => void
  /** Holds the confirmation until something is ready or accepted. */
  blocked?: boolean
  /** The idempotency key, when the server fixes it (in-person confirmations). */
  idemKey?: string
  children?: ReactNode
}

/** Review, send, and show only what the server has confirmed. */
export function MoneyFlow({ title, amount, currency, rows, note, confirm, done, doneHint, url, body, onBack, onClose, onFinished = onClose, blocked, idemKey, children }: FlowProps) {
  const { t } = useTranslation()
  const online = useOnline()
  const { state, submit, check } = useMoneyAction<(Partial<Operation> & { interestOperation?: Operation | null }) | null>(url, body, idemKey)
  const busy = state.step === 'sending' || state.step === 'checking'

  if (state.step === 'done') {
    const op = state.result
    const receipt = op?.id && op.recordedBy !== undefined && op.reference ? { id: op.id, reference: op.reference } : null
    // A payout has two receipts: the money handed over, and the one-time interest received with it.
    const interest = op?.interestOperation
    return (
      <Sheet title={title} onClose={onFinished}>
        <div className="py-4 text-center" role="status">
          <m.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 22 }} className="mx-auto grid size-16 place-items-center rounded-full bg-emerald-bright text-white">
            <Check className="size-8" strokeWidth={2.6} aria-hidden />
          </m.span>
          <p className="mt-4 text-lg font-semibold">{done}</p>
          <p className="money mt-1 text-3xl font-bold tracking-tight">{formatMoney(op?.amount ?? amount, currency)}</p>
          {op?.reference && <p className="mt-2 text-sm text-muted">{op.reference}</p>}
          {op?.type === 'REPAYMENT' && op.balanceAfter && <Rows className="mt-4 text-left" rows={[!isZero(op.interest!) && [t('operation.interest'), formatMoney(op.interest!, currency)], [t('operation.principal'), formatMoney(op.principal!, currency)], [t('loan.principalLeft'), formatMoney(op.balanceAfter, currency)]]} />}
          {interest && <Rows className="mt-4 text-left" rows={[[t('payout.interestReceived'), formatMoney(interest.amount, currency)], [t('operation.reference'), interest.reference]]} />}
          {doneHint && <p className="mx-auto mt-3 max-w-xs text-sm text-muted">{doneHint}</p>}
        </div>
        <div className="mt-3 space-y-3">
          {receipt && <ReceiptButton op={receipt} {...(interest ? { label: t('payout.receiptLoan') } : {})} />}
          {interest && <ReceiptButton op={interest} label={t('payout.receiptInterest')} />}
          <Button className="w-full" onClick={onFinished}>{t('pay.finish')}</Button>
        </div>
      </Sheet>
    )
  }
  if (state.step === 'checking' || state.step === 'unknown') {
    const checking = state.step === 'checking'
    return (
      <Sheet title={title} onClose={onClose} locked={checking}>
        <div className="py-6 text-center" role="status">
          {checking ? <Loader2 className="mx-auto size-10 animate-spin text-brand" aria-hidden /> : <CircleAlert className="mx-auto size-10 text-notice" aria-hidden />}
          <p className="mt-4 text-lg font-semibold">{t(checking ? 'pay.checking' : 'pay.unknown')}</p>
          <p className="mx-auto mt-2 max-w-sm text-[0.9375rem] text-muted">{t(checking ? 'pay.checkingHint' : 'pay.unknownHint')}</p>
        </div>
        {!checking && <Button className="w-full" onClick={() => void check()}>{t('pay.checkAgain')}</Button>}
      </Sheet>
    )
  }
  return (
    <Sheet title={title} onClose={onClose} locked={busy}>
      <p className="text-sm text-muted">{t('pay.review')}</p>
      <p className="money mt-1 text-4xl font-bold tracking-tight">{formatMoney(amount, currency)}</p>
      <Rows className="mt-3" rows={rows} />
      {children}
      {note && <p className="mt-3 rounded-2xl bg-notice-tint px-4 py-3 text-sm text-notice">{note}</p>}
      {state.step === 'failed' && (
        <div role="alert" className="mt-3 rounded-2xl bg-danger-tint px-4 py-3 text-sm text-danger">
          <p className="font-semibold">{t('pay.failed')}</p>
          <p className="mt-0.5">{errorText(state.error)}</p>
        </div>
      )}
      {!online && <p role="alert" className="mt-3 flex gap-2 rounded-2xl bg-notice-tint px-4 py-3 text-sm text-notice"><WifiOff className="size-4 shrink-0" aria-hidden />{t('net.offline')}</p>}
      <div className="mt-5 flex gap-3">
        {onBack && <Button variant="secondary" disabled={busy} onClick={onBack}>{t('common.back')}</Button>}
        <Button className="flex-1" busy={busy} disabled={!online || blocked} onClick={() => void submit()}>{busy ? t('pay.sending') : confirm}</Button>
      </div>
    </Sheet>
  )
}

const METHODS: Method[] = ['CASH', 'MOBILE_MONEY', 'BANK']
const schema = z
  .object({ amount: z.string(), method: z.enum(['CASH', 'MOBILE_MONEY', 'BANK']), externalRef: z.string().trim().max(60), loanId: z.string().optional() })
  .superRefine((v, ctx) => {
    if (!parseAmount(v.amount, 'USD')) ctx.addIssue({ code: 'custom', path: ['amount'], message: 'pay.badAmount' })
    if (v.method !== 'CASH' && v.externalRef.length < 3) ctx.addIssue({ code: 'custom', path: ['externalRef'], message: 'pay.badRef' })
  })
type PaymentFields = z.infer<typeof schema>

interface PaymentProps {
  kind: 'CONTRIBUTION' | 'REPAYMENT'
  title: string
  loans?: Loan[]
  /** Staff only: who is paying. Without it, the payment is announced by the signed-in partner. */
  partner?: { id: string; fullName: string; reference: string }
  onClose: () => void
  /**
   * Another way to finish the same form: confirmation on the holder's phone. Offered as a choice, or the
   * only way (`only`). It receives the checked figures and the summary lines shown on review.
   */
  alternative?: { label: string; only?: boolean; render: (body: Reviewed, summary: { rows: ([string, string] | null | false)[]; amount: Money; currency: Currency }, back: () => void) => ReactNode }
}
export interface Reviewed { kind: 'CONTRIBUTION' | 'REPAYMENT'; currency: Currency; amount: Money; loanId?: string; method: Method; externalRef?: string }

/** One form for both situations: staff receiving money, and a partner announcing a payment. */
export function PaymentSheet({ kind, title, loans = [], partner, onClose, alternative }: PaymentProps) {
  const { t } = useTranslation()
  const { user } = useMe()
  const [review, setReview] = useState<PaymentFields | null>(null)
  const [viaPhone, setViaPhone] = useState(Boolean(alternative?.only))
  const first = loans[0]
  const { register, control, handleSubmit, setValue, formState: { errors } } = useForm<PaymentFields>({
    resolver: zodResolver(schema),
    defaultValues: { amount: '', method: 'CASH', externalRef: '', loanId: first?.id ?? '' },
  })
  const v = useWatch({ control }) as PaymentFields
  const loan = kind === 'REPAYMENT' ? loans.find((l) => l.id === v.loanId) : undefined
  const currency: Currency = 'USD'
  const message = (key?: string) => (key ? t(key as 'pay.badAmount') : undefined)

  // How the server will split this repayment between interest and principal, before anything is sent.
  const split = useQuery({
    queryKey: [user.id, 'quote', loan?.id, review?.amount],
    queryFn: () => send<RepaymentQuote>('post', `${partner ? '/collect' : '/partner'}/loans/${loan!.id}/repayment-quote`, { amount: parseAmount(review!.amount, currency) }),
    enabled: Boolean(review && loan),
    gcTime: 0,
  })

  if (review && alternative && viaPhone) {
    const amount = parseAmount(review.amount, currency)!
    return alternative.render(
      { kind, currency, amount, method: review.method, ...(loan ? { loanId: loan.id } : {}), ...(review.method !== 'CASH' ? { externalRef: review.externalRef } : {}) },
      {
        amount, currency, rows: [
          partner ? [t('operation.partner'), `${partner.fullName}, ${partner.reference}`] : null,
          [t('ops.type'), t(`operation.${kind}`)],
          loan ? [t('loan.title'), loan.reference] : null,
          [t('method.label'), t(`method.${review.method}`)],
          review.method !== 'CASH' && [t('operation.externalRef'), review.externalRef.toUpperCase()],
        ],
      },
      () => setReview(null),
    )
  }
  if (review) {
    const amount = parseAmount(review.amount, currency)!
    return (
      <MoneyFlow
        title={title}
        amount={amount}
        currency={currency}
        rows={[
          partner ? [t('operation.partner'), `${partner.fullName}, ${partner.reference}`] : null,
          loan ? [t('loan.title'), loan.reference] : null,
          split.data && !isZero(split.data.interest) ? [t('operation.interest'), formatMoney(split.data.interest, currency)] : null,
          split.data ? [t('operation.principal'), formatMoney(split.data.principal, currency)] : null,
          split.data ? [t('pay.leftAfter'), split.data.closesLoan ? t('pay.closes') : formatMoney(split.data.totalLeft, currency)] : null,
          [t('method.label'), t(`method.${review.method}`)],
          review.method !== 'CASH' && [t('operation.externalRef'), review.externalRef.toUpperCase()],
        ]}
        confirm={partner ? t('request.accept') : t('request.submit')}
        done={partner ? t('pay.done') : t('request.sent')}
        {...(partner ? {} : { doneHint: t('request.sentHint') })}
        url={partner ? '/collect/payments' : '/partner/requests'}
        body={{
          kind, currency, amount, method: review.method,
          ...(partner ? { partnerId: partner.id } : {}),
          ...(loan ? { loanId: loan.id } : {}),
          ...(review.method !== 'CASH' ? { externalRef: review.externalRef } : {}),
        }}
        onBack={() => setReview(null)}
        onClose={onClose}
        blocked={Boolean(loan && !split.data)}
      >
        {split.error ? <div className="mt-3"><ErrorNote error={split.error} /></div> : null}
      </MoneyFlow>
    )
  }
  const chip = (label: string, value: Money) => (
    <button type="button" className="money min-h-11 rounded-full border border-line px-4 text-sm font-medium hover:bg-sunken" onClick={() => setValue('amount', value, { shouldValidate: true })}>{label}</button>
  )
  return (
    <Sheet title={title} onClose={onClose}>
      <form className="space-y-5" noValidate onSubmit={(e) => void handleSubmit(setReview)(e)}>
        {!partner && !alternative?.only && <p className="text-sm text-muted">{t('request.hint')}</p>}
        {kind === 'REPAYMENT' && loans.length > 1 && (
          <Select label={t('pay.loan')} {...register('loanId')}>
            {loans.map((l) => <option key={l.id} value={l.id}>{l.reference} · {formatMoney(l.totalDue, l.currency)}</option>)}
          </Select>
        )}
        <div>
          <Input label={`${t('pay.amount')} (${currency})`} inputMode="decimal" autoComplete="off" placeholder="0" className="money h-16 text-3xl font-bold" error={message(errors.amount?.message)} {...register('amount')} />
          {loan && (
            <div className="mt-3 flex flex-wrap gap-2">
              {!isZero(loan.nextAmount) && loan.nextAmount !== loan.totalDue && chip(t('pay.payNext', { amount: formatMoney(loan.nextAmount, currency) }), loan.nextAmount)}
              {chip(t('pay.payAll', { amount: formatMoney(loan.totalDue, currency) }), loan.totalDue)}
            </div>
          )}
        </div>
        <Segmented label={t('method.label')} value={v.method} onChange={(m) => setValue('method', m)} options={METHODS.map((m) => ({ value: m, label: t(`method.${m}`) }))} />
        {v.method !== 'CASH' && <Input label={t('pay.ref')} hint={t('pay.refHint')} autoCapitalize="characters" autoComplete="off" error={message(errors.externalRef?.message)} {...register('externalRef')} />}
        {alternative && !alternative.only && (
          <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border border-line px-4 py-3 text-[0.9375rem]">
            <input type="checkbox" className="size-5 accent-[var(--color-brand)]" checked={viaPhone} onChange={(e) => setViaPhone(e.target.checked)} />
            <span>{alternative.label}</span>
          </label>
        )}
        <Button type="submit" className="w-full">{t('common.continue')}</Button>
      </form>
    </Sheet>
  )
}

/** A decision that needs a written reason. */
export function ReasonSheet({ title, hint, confirm, onSubmit, onClose, busy, error }: { title: string; hint?: string; confirm: string; onSubmit: (reason: string) => void; onClose: () => void; busy: boolean; error?: ReactNode }) {
  const { t } = useTranslation()
  const [reason, setReason] = useState('')
  return (
    <Sheet title={title} onClose={onClose} locked={busy}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSubmit(reason.trim()) }}>
        {hint && <p className="text-[0.9375rem] text-muted">{hint}</p>}
        <Input label={t('loan.reason')} value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} autoFocus />
        {error}
        <Button type="submit" variant="danger" className="w-full" busy={busy} disabled={reason.trim().length < 3}>{confirm}</Button>
      </form>
    </Sheet>
  )
}
