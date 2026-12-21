import { Info } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Card } from '../../components/ui'
import { formatMoney, formatRate } from '../../lib/format'
import type { LoanRuleInfo } from '../../lib/types'

/** The rule every borrower should read before asking: amount + the monthly rate, from the day of payout. */
export function LoanRule({ rule }: { rule: LoanRuleInfo }) {
  const { t } = useTranslation()
  const { example } = rule
  return (
    <Card className="border-brand/20 bg-tint/60">
      <p className="flex items-center gap-2 font-semibold text-brand"><Info className="size-5 shrink-0" aria-hidden />{t('rule.title')}</p>
      <p className="mt-2 text-[0.9375rem]">{t('rule.body', { rate: formatRate(rule.rateBps) })}</p>
      <p className="mt-1 text-[0.9375rem]">{t(`rule.start${rule.interestRule}`)}</p>
      <p className="mt-2 text-sm text-muted">{t('rule.example', { amount: formatMoney(example.amount, example.currency), total: formatMoney(example.total, example.currency), interest: formatMoney(example.interest, example.currency) })}</p>
    </Card>
  )
}
