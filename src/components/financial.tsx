import { ArrowDownLeft, ArrowUpRight, Banknote, Building2, Check, ChevronRight, CircleDot, Clock, Download, HandCoins, History, Percent, Scale, Undo2, X, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { download } from '../lib/api'
import { errorText } from '../lib/errors'
import { formatDateTime, formatDay, formatMoney, formatShortDay } from '../lib/format'
import type { Currency, Loan, LoanStage, Money, Operation, OperationType, Origin, PaymentRequest } from '../lib/types'
import { useUi } from '../stores/ui'
import { Badge, Button, Rows, Sheet } from './ui'
import { cx } from '../lib/cx'

/** Personal amounts follow the "hide amounts" switch; `always` is for amounts being acted on. */
export function Amount({ value, currency, always, className }: { value: Money; currency: Currency; always?: boolean; className?: string }) {
  const hidden = useUi((s) => s.hidden)
  return <span className={cx('money', className)}>{hidden && !always ? '••••' : formatMoney(value, currency)}</span>
}

const ICONS: Record<OperationType, LucideIcon> = {
  CONTRIBUTION: ArrowDownLeft, REPAYMENT: HandCoins, DISBURSEMENT: ArrowUpRight, INTEREST: Percent, OPENING_CASH: Banknote, COMPANY_PAYOUT: Building2, CASH_SURPLUS: Scale, CASH_SHORTAGE: Scale, REVERSAL: Undo2,
}

/** Shown on what comes from before the app. Nothing on today's operations. */
export function OriginBadge({ origin }: { origin: Origin }) {
  const { t } = useTranslation()
  return origin === 'CURRENT' ? null : <Badge tone="neutral" icon={History}>{t(`origin.${origin}`)}</Badge>
}

/**
 * `staff` shows the partner's name first; a partner reading their own list sees the type first. `detailed`
 * adds what an account statement needs: full date, reference, and who confirmed it.
 */
export function OperationList({ items, staff, detailed, footer }: { items: Operation[]; staff?: boolean | undefined; detailed?: boolean | undefined; footer?: ((op: Operation, close: () => void) => React.ReactNode) | undefined }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState<Operation | null>(null)
  return (
    <>
      <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
        {items.map((op) => {
          const Icon = ICONS[op.type]
          const reversed = op.status === 'REVERSED'
          const name = staff && op.partner ? op.partner.fullName : t(`operation.${op.type}`)
          return (
            <li key={op.id}>
              <button type="button" onClick={() => setOpen(op)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-sunken/60 focus-visible:-outline-offset-2">
                <span className={cx('grid size-10 shrink-0 place-items-center rounded-full', reversed || op.type === 'REVERSAL' ? 'bg-sunken text-muted' : 'bg-tint text-positive')}>
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{name}</span>
                  <span className={cx('block text-[0.8125rem] text-muted', !detailed && 'truncate')}>
                    {staff && op.partner ? `${t(`operation.${op.type}`)} · ` : ''}{!op.effectiveAt ? t('fiche.unknownDate') : detailed || op.origin !== 'CURRENT' ? formatDay(op.effectiveAt) : formatShortDay(op.effectiveAt)}
                  </span>
                  {detailed && <span className="block text-[0.8125rem] text-muted">{op.reference}</span>}
                  {detailed && op.recordedBy && <span className="block text-[0.8125rem] text-muted">{t(`method.${op.method}`)} · {t('fiche.confirmedBy', { name: op.recordedBy.fullName })}</span>}
                  {op.origin !== 'CURRENT' && <span className="mt-1 block"><OriginBadge origin={op.origin} /></span>}
                </span>
                <span className="shrink-0 text-right">
                  <Amount value={op.amount} currency={op.currency} always={Boolean(staff)} className={cx('block font-semibold', reversed && 'text-muted line-through')} />
                  {reversed && <span className="text-xs font-medium text-muted">{t('operation.REVERSED')}</span>}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {open && <OperationSheet op={open} onClose={() => setOpen(null)} footer={footer?.(open, () => setOpen(null))} />}
    </>
  )
}

export function ReceiptButton({ op, label }: { op: Pick<Operation, 'id' | 'reference'>; label?: string }) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    try {
      await download(`/operations/${op.id}/receipt.pdf`, `${op.reference}.pdf`)
    } catch (error) {
      toast.error(errorText(error))
    } finally {
      setBusy(false)
    }
  }
  return <Button variant="secondary" className="w-full" icon={Download} busy={busy} onClick={() => void run()}>{label ?? t('operation.receipt')}</Button>
}

export function OperationSheet({ op, onClose, footer }: { op: Operation; onClose: () => void; footer?: React.ReactNode }) {
  const { t } = useTranslation()
  const money = (v: Money) => formatMoney(v, op.currency)
  const past = op.origin !== 'CURRENT'
  const withLoan = op.type === 'REPAYMENT' || op.type === 'INTEREST' || (op.type === 'REVERSAL' && op.loanId)
  return (
    <Sheet title={t(`operation.${op.type}`)} onClose={onClose}>
      <p className="money text-3xl font-bold tracking-tight">{money(op.amount)}</p>
      <p className="mt-2 text-[0.9375rem] text-muted">{t(`explain.${op.status === 'REVERSED' ? 'REVERSED' : op.type}`)}</p>
      <div className="mt-3">
        <span className="flex flex-wrap gap-1.5">{op.status === 'POSTED' ? <Badge tone="positive" icon={Check}>{t('operation.POSTED')}</Badge> : <Badge tone="neutral" icon={Undo2}>{t('operation.REVERSED')}</Badge>}<OriginBadge origin={op.origin} /></span>
      </div>
      <Rows className="mt-3" rows={[
        [t('operation.reference'), op.reference],
        [t('operation.date'), !op.effectiveAt ? t('fiche.unknownDate') : past ? formatDay(op.effectiveAt) : formatDateTime(op.effectiveAt)],
        past && [t('operation.enteredOn'), formatDateTime(op.createdAt)],
        op.partner && [t('operation.partner'), `${op.partner.fullName}, ${op.partner.reference}`],
        op.type === 'CONTRIBUTION' && op.balanceAfter ? [t('operation.savingsAfter'), money(op.balanceAfter)] : null,
        Boolean(withLoan) && op.type !== 'INTEREST' && [t('operation.principal'), money(op.principal)],
        Boolean(withLoan) && [t('operation.interest'), money(op.interest)],
        Boolean(withLoan && op.groupInterest && !past) && [t('operation.groupShare'), money(op.groupInterest!)],
        Boolean(withLoan && op.companyInterest && !past) && [t('operation.companyShare'), money(op.companyInterest!)],
        op.type === 'REPAYMENT' && op.balanceAfter ? [t('loan.principalLeft'), money(op.balanceAfter)] : null,
        [t('method.label'), t(`method.${op.method}`)],
        op.externalRef && [t('operation.externalRef'), op.externalRef],
        op.note && [t('operation.note'), op.note],
        op.recordedBy && [t('operation.recordedBy'), op.recordedBy.fullName],
      ].map((r) => r || null) as ([string, string] | null)[]} />
      <div className="mt-5 space-y-3">
        <ReceiptButton op={op} />
        {footer}
      </div>
    </Sheet>
  )
}

const LOAN_TONE: Record<LoanStage, { tone: 'positive' | 'notice' | 'danger' | 'neutral'; icon: LucideIcon }> = {
  PENDING: { tone: 'notice', icon: Clock }, AWAITING_PAYOUT: { tone: 'positive', icon: Check }, ACTIVE: { tone: 'neutral', icon: HandCoins }, PARTIAL: { tone: 'neutral', icon: CircleDot }, OVERDUE: { tone: 'danger', icon: Clock },
  REPAID: { tone: 'positive', icon: Check }, REJECTED: { tone: 'danger', icon: X }, CANCELLED: { tone: 'neutral', icon: X },
}
export function LoanBadge({ loan }: { loan: Pick<Loan, 'stage'> }) {
  const { t } = useTranslation()
  return <Badge {...LOAN_TONE[loan.stage]}>{t(`loan.stage.${loan.stage}`)}</Badge>
}

export function LoanRow({ loan, to }: { loan: Loan; to: string }) {
  const { t } = useTranslation()
  const active = loan.status === 'ACTIVE'
  return (
    <Link to={to} className="block min-w-0 rounded-3xl border border-line bg-surface p-4 shadow-card transition hover:border-brand/40 active:scale-[0.99]">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-0 grow basis-40">
          <p className="truncate font-medium">{loan.partner?.fullName ?? loan.purpose ?? t('loan.title')}</p>
          <p className="mt-0.5 truncate text-[0.8125rem] text-muted">{loan.reference}{loan.termMonths ? ` · ${t('loan.months', { count: loan.termMonths })}` : ''}</p>
        </div>
        <LoanBadge loan={loan} />
      </div>
      <div className="mt-3 flex items-end justify-between gap-3">
        <div>
          <p className="text-[0.8125rem] text-muted">{active ? t('loan.left') : t('loan.borrowed')}</p>
          <Amount value={active ? loan.totalDue : loan.amount} currency={loan.currency} always={Boolean(loan.partner)} className="text-xl font-bold tracking-tight" />
          {!active && loan.disbursedOn === null && loan.interestRule === 'UPFRONT' && <p className="text-[0.8125rem] text-muted">{t('loan.interestAtPayout')} : <Amount value={loan.interestTotal} currency={loan.currency} always={Boolean(loan.partner)} /></p>}
        </div>
        {active && loan.nextDueOn && (
          <p className={cx('text-right text-[0.8125rem]', loan.overdue ? 'font-medium text-danger' : 'text-muted')}>
            {loan.overdue ? t('loan.lateSince', { date: formatShortDay(loan.nextDueOn) }) : t('loan.dueOn', { date: formatShortDay(loan.nextDueOn) })}
          </p>
        )}
        {!active && <ChevronRight className="size-5 text-muted" aria-hidden />}
      </div>
    </Link>
  )
}

const REQUEST_TONE = { PENDING: ['notice', Clock], CONFIRMED: ['positive', Check], REJECTED: ['danger', X], CANCELLED: ['neutral', X] } as const
export function RequestCard({ request, actions }: { request: PaymentRequest; actions?: React.ReactNode }) {
  const { t } = useTranslation()
  const [tone, icon] = REQUEST_TONE[request.status]
  return (
    <li className="rounded-3xl border border-line bg-surface p-4 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{request.partner?.fullName ?? t(`operation.${request.kind}`)}</p>
          <p className="mt-0.5 text-[0.8125rem] text-muted">
            {request.partner ? `${t(`operation.${request.kind}`)} · ` : ''}{t(`method.${request.method}`)} · {formatShortDay(request.createdAt)}
          </p>
        </div>
        <Amount value={request.amount} currency={request.currency} always className="text-lg font-bold" />
      </div>
      {request.externalRef && <p className="mt-2 text-sm break-all text-muted">{t('operation.externalRef')} : <span className="font-medium text-ink">{request.externalRef}</span></p>}
      {request.reason && <p className="mt-2 text-sm text-muted">{t('operation.note')} : {request.reason}</p>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {actions ?? <Badge tone={tone} icon={icon}>{t(`request.${request.status}`)}</Badge>}
      </div>
    </li>
  )
}
