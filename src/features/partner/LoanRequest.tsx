import { useQuery } from '@tanstack/react-query'
import { CircleAlert, Lock } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { MoneyFlow } from '../../components/MoneyFlow'
import { Button, Card, Empty, ErrorNote, Explain, Input, Loaded, PageTitle, Rows, Skeleton } from '../../components/ui'
import { ApiError, send, useApi } from '../../lib/api'
import { errorText } from '../../lib/errors'
import { formatMoney, formatRate, parseAmount } from '../../lib/format'
import type { Currency, LoanPolicy, LoanRuleInfo, Quote } from '../../lib/types'
import { LoanRule } from './LoanRule'
import { useMe } from '../../stores/session'
import { usePersonalPath } from '../../lib/workspace'

export function LoanRequest() {
  const personal = usePersonalPath()
  const { t } = useTranslation()
  const query = useApi<{ policy: LoanPolicy | null; rule: LoanRuleInfo | null }>('/partner/loans')
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title={t('loan.ask')} back={personal('/loans')} />
      <Loaded query={query}>{({ policy, rule }) => (policy ? <div className="space-y-6">{rule && <LoanRule rule={rule} />}<Form policy={policy} /></div> : <Empty icon={Lock} title={t('loan.locked')} />)}</Loaded>
    </div>
  )
}

function Form({ policy }: { policy: LoanPolicy }) {
  const personal = usePersonalPath()
  const { t } = useTranslation()
  const { user } = useMe()
  const navigate = useNavigate()
  const currency: Currency = 'USD'
  // Someone on the list of a date arrives with the amount planned for them. They can still change it.
  const [params] = useSearchParams()
  const [text, setText] = useState(parseAmount(params.get('amount') ?? '', 'USD') ?? '')
  const [term, setTerm] = useState(Math.min(3, policy.maxTermMonths))
  const [purpose, setPurpose] = useState('')
  const [accepted, setAccepted] = useState('')
  const [review, setReview] = useState<Quote | null>(null)

  const amount = parseAmount(text, currency)
  const wanted = amount ? { currency, amount, termMonths: term } : null
  const wantedKey = JSON.stringify(wanted)
  const [asked, setAsked] = useState(wantedKey)
  useEffect(() => {
    const timer = setTimeout(() => setAsked(wantedKey), 350)
    return () => clearTimeout(timer)
  }, [wantedKey])

  // Every figure comes from the server, and the request sends back only the number of this quotation.
  const query = useQuery({
    queryKey: [user.id, 'quote', asked],
    queryFn: () => send<Quote>('post', '/partner/loans/quote', JSON.parse(asked)),
    enabled: asked !== 'null',
    placeholderData: (old) => old,
    staleTime: 20 * 60_000,
    refetchOnWindowFocus: false,
  })
  const quote = amount ? query.data : undefined
  const current = Boolean(quote) && asked === wantedKey && !query.isPlaceholderData && !query.error
  const money = (v: string) => formatMoney(v, quote!.currency)
  return (
    <form className="space-y-7" onSubmit={(e) => { e.preventDefault(); setReview(quote!) }}>
      <div className="space-y-6">
        <Input label={`${t('pay.amount')} (${currency})`} inputMode="decimal" autoComplete="off" placeholder="0" className="money h-16 text-3xl font-bold" value={text} onChange={(e) => setText(e.target.value)} error={text && !amount ? t('pay.badAmount') : undefined} />
        <div>
          <label htmlFor="term" className="flex items-baseline justify-between text-sm font-medium"><span>{t('loan.term')}</span><span className="text-lg font-bold">{t('loan.months', { count: term })}</span></label>
          <input id="term" type="range" min={1} max={policy.maxTermMonths} value={term} onChange={(e) => setTerm(Number(e.target.value))} className="mt-2 h-11 w-full accent-brand" />
        </div>
        <Input label={`${t('loan.purpose')} (${t('common.optional')})`} maxLength={300} value={purpose} onChange={(e) => setPurpose(e.target.value)} />
      </div>

      {query.error && amount ? <ErrorNote error={query.error} /> : null}
      {amount && !quote && !query.error && <Skeleton className="h-72" />}
      {quote && (
        <div className={`space-y-8 transition-opacity ${current ? '' : 'opacity-50'}`} aria-busy={!current}>
          <Card>
            <p className="text-sm text-muted">{t('quote.receive')}</p>
            <p className="money mt-1 text-4xl font-bold tracking-tight">{money(quote.received)}</p>
            <ol className="mt-5 space-y-4">
              {([['quote.stepPay', quote.interest, 'quote.stepPayHint'], ['quote.stepRepay', quote.toRepay, 'quote.stepRepayHint']] as const).map(([title, value, hint], i) => (
                <li key={title} className="flex gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-tint text-sm font-bold text-brand">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-baseline justify-between gap-x-3 font-semibold"><span>{t(title)}</span><span className="money">{money(value)}</span></p>
                    <p className="mt-0.5 text-sm text-muted">{t(hint, { rate: formatRate(quote.rateBps) })}</p>
                    {i === 1 && <p className="money mt-2 flex flex-wrap gap-2 text-sm font-semibold">{quote.parts.map((p, n) => <span key={n} className="rounded-xl bg-sunken px-3 py-1.5">{money(p)}</span>)}</p>}
                  </div>
                </li>
              ))}
            </ol>
            <Rows className="mt-4 border-t border-line" rows={[
              [t('quote.group', { rate: formatRate(quote.groupBps) }), money(quote.groupInterest)],
              [t('quote.company', { rate: formatRate(quote.companyBps) }), money(quote.companyInterest)],
              [t('quote.fees'), t('quote.none')],
              [t('loan.term'), t('loan.months', { count: quote.termMonths })],
            ]} />
            <p className="mt-2 text-[0.8125rem] text-muted">{t('quote.estimate')}</p>
          </Card>
          <Explain topics={['interest', 'early', 'late', 'limit']} />

          {quote.refusal ? (
            <p role="alert" className="flex gap-3 rounded-2xl bg-notice-tint px-4 py-3 text-[0.9375rem] text-notice"><CircleAlert className="mt-0.5 size-5 shrink-0" aria-hidden /><span><b className="block">{t('quote.refused')}</b>{errorText(new ApiError(quote.refusal.code, quote.refusal.details))}</span></p>
          ) : (
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-surface p-4">
              <input type="checkbox" className="mt-0.5 size-6 shrink-0 accent-brand" checked={accepted === quote.id} onChange={(e) => setAccepted(e.target.checked ? quote.id : '')} />
              <span className="text-[0.9375rem]">{t('quote.accept', { interest: money(quote.interest), total: money(quote.toRepay) })}</span>
            </label>
          )}
        </div>
      )}
      <Button type="submit" className="w-full" disabled={!current || Boolean(quote?.refusal) || accepted !== quote?.id}>{t('common.continue')}</Button>
      {review && (
        <MoneyFlow
          title={t('loan.ask')} amount={review.amount} currency={review.currency}
          rows={[[t('loan.term'), t('loan.months', { count: review.termMonths })], [t('payout.interestToPay'), money(review.interest)], [t('loan.total'), money(review.toRepay)], [t('parts.heading'), review.parts.map((p) => money(p)).join(' + ')], purpose.trim() ? [t('loan.purposeShort'), purpose.trim()] : null]}
          confirm={t('loan.send')} done={t('loan.sent')} doneHint={t('loan.sentHint')} url="/partner/loans"
          body={{ quoteId: review.id, accepted: true, ...(purpose.trim() ? { purpose: purpose.trim() } : {}) }}
          onClose={() => { setReview(null); void query.refetch() }} onFinished={() => void navigate(personal('/loans'))}
        />
      )}
    </form>
  )
}
