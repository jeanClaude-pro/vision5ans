import { ArrowDownLeft, ArrowUpRight, BadgeCheck, Check, Clock, HandCoins, Percent, Receipt, Undo2, UserRound, X, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { OperationSheet } from '../../components/financial'
import { Empty, Loaded, More } from '../../components/ui'
import { get, useHistory } from '../../lib/api'
import { cx } from '../../lib/cx'
import { errorText } from '../../lib/errors'
import { formatDay, formatMoney, isZero } from '../../lib/format'
import type { Operation, TimelineItem } from '../../lib/types'
import { useUi } from '../../stores/ui'
import { usePersonalPath } from '../../lib/workspace'

const GOOD = 'bg-tint text-positive'
const WAIT = 'bg-notice-tint text-notice'
const BAD = 'bg-danger-tint text-danger'
const CALM = 'bg-sunken text-muted'
const LOOK: Record<string, [LucideIcon, string]> = {
  CONTRIBUTION: [ArrowDownLeft, GOOD], REPAYMENT: [HandCoins, GOOD], DISBURSEMENT: [ArrowUpRight, GOOD], INTEREST: [Percent, GOOD], REVERSAL: [Undo2, CALM], DISBURSEMENT_REVERSED: [Undo2, CALM], INTEREST_REVERSED: [Undo2, CALM], CONTRIBUTION_REVERSED: [Undo2, CALM], REPAYMENT_REVERSED: [Undo2, CALM],
  LOAN_SUBMITTED: [Clock, WAIT], LOAN_APPROVED: [Check, GOOD], LOAN_REJECTED: [X, BAD], LOAN_CANCELLED: [X, CALM], LOAN_REPAID: [BadgeCheck, GOOD], INTEREST_CHARGED: [Percent, CALM],
  REQUEST_PENDING: [Clock, WAIT], REQUEST_REJECTED: [X, BAD], REQUEST_CANCELLED: [X, CALM], ACCOUNT_CREATED: [UserRound, CALM], ACCOUNT_OPENED: [BadgeCheck, GOOD],
}

/** The whole story, newest first, in sentences built from what the server recorded. */
export function Timeline({ limit }: { limit?: number }) {
  const personal = usePersonalPath()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const hidden = useUi((s) => s.hidden)
  const [open, setOpen] = useState<Operation | null>(null)
  const query = useHistory<TimelineItem>('/partner/timeline', limit ? { limit } : {})

  const sentence = (i: TimelineItem) => {
    const money = Object.fromEntries(Object.entries(i.values).map(([k, v]) => [k, hidden ? '••••' : formatMoney(v, i.currency!)]))
    const text = { ...i.text, ...money, ...(i.text.dueOn ? { dueOn: formatDay(i.text.dueOn) } : {}) }
    const variant =
      i.text.origin && i.text.origin !== 'CURRENT' && ['CONTRIBUTION', 'REPAYMENT', 'DISBURSEMENT', 'INTEREST'].includes(i.kind) ? `PAST_${i.kind}`
        : i.kind === 'CONTRIBUTION' && !i.values.balance ? 'CONTRIBUTION_SHORT'
        : i.kind === 'REPAYMENT' ? (!i.values.balance ? 'REPAYMENT_SHORT' : isZero(i.values.interest ?? '0') ? (isZero(i.values.balance) ? 'REPAYMENT_CAPITAL_LAST' : 'REPAYMENT_CAPITAL') : isZero(i.values.balance) ? 'REPAYMENT_LAST' : 'REPAYMENT')
          : i.kind === 'REQUEST_PENDING' && i.text.payment === 'REPAYMENT' ? 'REQUEST_PENDING_REPAYMENT' : i.kind
    return t(`story.${variant}` as 'story.CONTRIBUTION', text)
  }
  const show = async (i: TimelineItem) => {
    if (i.operationId) {
      try {
        setOpen(await get<Operation>(`/operations/${i.operationId}`))
      } catch (error) {
        toast.error(errorText(error))
      }
    } else if (i.loanId) void navigate(personal(`/loans/${i.loanId}`))
  }
  return (
    <>
      <Loaded query={query}>
        {(items) => {
          if (!items.length) return <Empty icon={Receipt} title={t('operation.empty')} hint={t('operation.emptyHint')} />
          return (
            <>
              <ol className="relative">
                {items.map((i, n) => {
                  const [Icon, tone] = LOOK[i.kind] ?? [Receipt, CALM]
                  const day = formatDay(i.at)
                  const link = Boolean(i.operationId ?? i.loanId)
                  return (
                    <li key={i.id}>
                      {(n === 0 || formatDay(items[n - 1]!.at) !== day) && <p className="pt-4 pb-1 text-[0.8125rem] font-semibold text-muted first:pt-0">{day}</p>}
                      <button type="button" disabled={!link} onClick={() => void show(i)} className={cx('-mx-2 flex w-[calc(100%+1rem)] items-start gap-3 rounded-2xl px-2 py-2.5 text-left', link && 'transition hover:bg-sunken active:scale-[0.99]')}>
                        <span className={cx('mt-0.5 grid size-9 shrink-0 place-items-center rounded-full', tone)}><Icon className="size-4.5" aria-hidden /></span>
                        <span className="min-w-0 flex-1 text-[0.9375rem] leading-snug"><span className="block">{sentence(i)}</span>{i.text.reference && <span className="mt-0.5 block text-[0.8125rem] text-muted">{i.text.reference}</span>}</span>
                      </button>
                    </li>
                  )
                })}
              </ol>
              {!limit && <More query={query} />}
            </>
          )
        }}
      </Loaded>
      {open && <OperationSheet op={open} onClose={() => setOpen(null)} />}
    </>
  )
}
