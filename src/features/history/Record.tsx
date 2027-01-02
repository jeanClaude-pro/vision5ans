import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router-dom'
import { ReasonSheet } from '../../components/MoneyFlow'
import { Button, Card, ErrorNote, Loaded, PageTitle, Rows, Section, SectionLink } from '../../components/ui'
import { ApiError, useApi } from '../../lib/api'
import { formatDateTime, formatDay, formatMoney, formatMonthYear, formatRate, isZero } from '../../lib/format'
import type { Impact, Money, PastRecord } from '../../lib/types'
import { useAction } from '../../lib/useAction'
import { RecordBadge } from './shared'

/** What a record changes, in the words of the person deciding. Always says what happens to the till. */
export function ImpactCard({ impact }: { impact: Impact }) {
  const { t } = useTranslation()
  const money = (v: Money) => formatMoney(v, 'USD')
  return (
    <Card>
      <h2 className="font-semibold">{t('history.impact')}</h2>
      <Rows className="mt-1" rows={[
        impact.savingsAfter !== null && [t('fiche.savings'), <>{money(impact.savingsBefore!)} → <b>{money(impact.savingsAfter)}</b></>],
        impact.loanOutstanding !== null && [t('history.leftToRepay'), <b key="l">{money(impact.loanOutstanding)}</b>],
        impact.interestOutstanding !== null && !isZero(impact.interestOutstanding) && [t('loan.interestDue'), money(impact.interestOutstanding)],
        impact.loanStatus !== null && [t('history.loanWillBe'), t(`loan.stage.${impact.loanStatus}`)],
        [t('history.cashToday'), isZero(impact.cashChange) ? t('history.cashUnchanged') : `+ ${money(impact.cashChange)}`],
      ]} />
    </Card>
  )
}

export function MissingNote({ facts }: { facts: string[] }) {
  const { t } = useTranslation()
  if (!facts.length) return null
  return <p className="rounded-2xl bg-notice-tint px-4 py-3 text-sm text-notice">{t('history.missing')} : {facts.map((f) => t(`history.fact.${f}`)).join(', ')}. {t('history.missingHint')}</p>
}

export function HistoryRecord() {
  const { t } = useTranslation()
  const { id } = useParams()
  const query = useApi<PastRecord>(`/history/records/${id}`)
  const [sheet, setSheet] = useState<'reject' | 'reverse' | null>(null)
  const { run, busy, error, clear } = useAction()
  const act = (what: 'approve' | 'reject' | 'cancel' | 'reverse', reason?: string) =>
    void run('post', `/history/records/${id}/${what}`, reason ? { reason } : {}, t(`history.did.${what}`)).then((ok) => ok && setSheet(null))
  return (
    <div className="mx-auto max-w-2xl">
      <Loaded query={query}>
        {(r) => {
          const money = (v: Money) => formatMoney(v, r.currency)
          return (
            <>
              <PageTitle title={t(`history.kind.${r.kind}`)} back={r.importId ? `/history/import/${r.importId}` : '/history'} action={r.member ? <SectionLink to={`/fiche/${r.member.id}`}>{t('fiche.short')}</SectionLink> : undefined} />
              <div className="space-y-5">
                <Card>
                  <RecordBadge status={r.status} />
                  <p className="money mt-3 text-4xl font-bold tracking-tight">{money(r.amount)}</p>
                  <Rows className="mt-3" rows={[
                    r.member && [t('operation.partner'), <>{r.member.fullName}<span className="block text-[0.8125rem] font-normal text-muted">{r.member.reference}</span></>],
                    [t('history.occurredOn'), r.missing.includes('DATE') ? t('fiche.unknown') : formatDay(r.occurredOn)],
                    r.period !== null && [t('history.period'), formatMonthYear(`${r.period}-15`)],
                    [t('method.label'), t(`method.${r.method}`)],
                    r.loanRef?.reference ? [t('loan.title'), r.loanRef.reference] : null,
                    !isZero(r.interest) && [t('history.interestWith'), money(r.interest)],
                    r.originalRef !== null && [t('history.originalRef'), r.originalRef],
                    r.evidence !== null && [t('history.evidence'), r.evidence],
                    r.note !== null && [t('history.note'), r.note],
                    [t('history.reason'), r.reason],
                  ]} />
                </Card>
                {r.loan && (
                  <Card>
                    <h2 className="font-semibold">{t('history.loanTerms')}</h2>
                    <Rows className="mt-1" rows={[
                      r.loan.dates.length ? [t('parts.dates'), <span key="d">{r.loan.dates.map((d) => <span key={d} className="block">{formatDay(d)}</span>)}</span>] : [t('loan.deadline'), r.loan.dueOn ? formatDay(r.loan.dueOn) : t('fiche.unknown')],
                      [t('loan.rate'), r.loan.rateBps !== null ? formatRate(r.loan.rateBps) : t('fiche.unknown')],
                      [t('loan.interestTotal'), r.missing.includes('INTEREST') ? t('fiche.unknown') : money(r.loan.interest)],
                      [t('history.interestPaid'), <>{money(r.loan.interestPaid)}{r.loan.interestPaidOn && <span className="block text-[0.8125rem] font-normal text-muted">{formatDay(r.loan.interestPaidOn)}</span>}</>],
                      !isZero(r.loan.companyInterestDue) && [t('history.companyShare'), money(r.loan.companyInterestDue)],
                      !isZero(r.loan.repaidUndated) && [t('history.repaidUndated'), money(r.loan.repaidUndated)],
                    ]} />
                    {r.loan.repayments.length > 0 && <>
                      <h3 className="mt-4 text-sm font-semibold">{t('history.repayments')}</h3>
                      <ul className="mt-1 divide-y divide-line">{r.loan.repayments.map((p, i) => <li key={i} className="flex justify-between gap-4 py-2.5 text-[0.9375rem]"><span className="text-muted">{formatDay(p.on)}{p.originalRef && ` · ${p.originalRef}`}</span><span className="money font-medium">{money(p.amount)}</span></li>)}</ul>
                    </>}
                  </Card>
                )}
                <MissingNote facts={r.missing} />
                {r.impact && <ImpactCard impact={r.impact} />}
                {r.problem && <ErrorNote error={new ApiError(r.problem.code, r.problem.details)} />}
                <Section title={t('history.trace')}>
                  <Card className="py-2"><Rows rows={[
                    [t('history.prepared'), <>{r.preparedBy?.fullName ?? '–'}<span className="block text-[0.8125rem] font-normal text-muted">{formatDateTime(r.createdAt)}</span></>],
                    r.decidedAt !== null && [t('history.decided'), <>{r.decidedBy?.fullName ?? '–'}<span className="block text-[0.8125rem] font-normal text-muted">{formatDateTime(r.decidedAt)}</span></>],
                    r.decision !== null && [t('loan.reason'), r.decision],
                  ]} /></Card>
                </Section>
                {r.status === 'PENDING' && !r.can.decide && <p className="rounded-2xl bg-sunken px-4 py-3 text-sm text-muted">{t(r.can.cancel ? 'history.waitOther' : 'history.waitBoss')}</p>}
                {error && !sheet ? <ErrorNote error={error} /> : null}
                {r.can.decide && (
                  <div className="flex gap-3">
                    <Button variant="secondary" disabled={busy} onClick={() => { clear(); setSheet('reject') }}>{t('review.reject')}</Button>
                    <Button className="flex-1" busy={busy} disabled={Boolean(r.problem)} onClick={() => act('approve')}>{t('history.approve')}</Button>
                  </div>
                )}
                {r.can.cancel && <Button variant="secondary" className="w-full" busy={busy} onClick={() => act('cancel')}>{t('history.withdraw')}</Button>}
                {r.can.reverse && <Button variant="secondary" className="w-full" onClick={() => { clear(); setSheet('reverse') }}>{t('history.reverse')}</Button>}
              </div>
              {sheet && <ReasonSheet title={t(sheet === 'reject' ? 'history.rejectTitle' : 'history.reverse')} {...(sheet === 'reverse' ? { hint: t('history.reverseHint') } : {})} confirm={t(sheet === 'reject' ? 'review.reject' : 'history.reverse')}
                busy={busy} error={error ? <ErrorNote error={error} /> : null} onClose={() => { setSheet(null); clear() }} onSubmit={(reason) => act(sheet, reason)} />}
            </>
          )
        }}
      </Loaded>
    </div>
  )
}
