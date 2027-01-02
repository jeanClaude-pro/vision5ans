import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, ErrorNote, Input, Sheet } from '../../components/ui'
import { formatMoney } from '../../lib/format'
import type { Loan } from '../../lib/types'
import { useAction } from '../../lib/useAction'
import { NEEDED, proposed, useCalendarDates } from './calendarDates'
import { ThreeDates } from './ThreeDates'

/** The three dates of a new loan, before it is accepted. */
export function ApproveDates({ loan, onNext, onClose }: { loan: Loan; onNext: (dates: { id: string; day: string }[]) => void; onClose: () => void }) {
  const { t } = useTranslation()
  const query = useCalendarDates()
  const [own, setOwn] = useState<string[] | null>(null)
  const chosen = own ?? proposed(query.data?.items)
  const dates = (query.data?.items ?? []).filter((d) => chosen.includes(d.id))
  return (
    <Sheet title={t('parts.title')} onClose={onClose}>
      <p className="mb-4 text-[0.9375rem] text-muted">{t('parts.intro', { amount: formatMoney(loan.amount, loan.currency), count: loan.termMonths ?? 0 })}</p>
      <ThreeDates query={query} chosen={chosen} onChange={setOwn} amount={loan.amount} />
      <Button className="mt-5 w-full" disabled={dates.length !== NEEDED} onClick={() => onNext(dates.map(({ id, day }) => ({ id, day })))}>{t('common.continue')}</Button>
    </Sheet>
  )
}

/** Choosing or changing the dates of a loan already accepted or running: only what is left is split again. */
export function ChangeDates({ loan, onClose }: { loan: Loan; onClose: () => void }) {
  const { t } = useTranslation()
  const query = useCalendarDates()
  const current = loan.parts?.map((p) => p.dateId)
  const [own, setOwn] = useState<string[] | null>(null)
  const items = query.data?.items ?? []
  const still = current?.filter((id) => items.some((d) => d.id === id))
  const chosen = own ?? (still?.length === NEEDED ? still : proposed(items))
  const [reason, setReason] = useState('')
  const { run, busy, error } = useAction()
  const left = loan.status === 'APPROVED' ? loan.amount : loan.principalOutstanding
  return (
    <Sheet title={t(loan.parts ? 'parts.change' : 'parts.set')} onClose={onClose} locked={busy}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void run('post', `/admin/loans/${loan.id}/dates`, { dates: chosen, reason: reason.trim() }, t('parts.saved')).then((ok) => ok && onClose()) }}>
        <p className="text-[0.9375rem] text-muted">{t('parts.changeIntro', { amount: formatMoney(left, loan.currency) })}</p>
        <ThreeDates query={query} chosen={chosen} onChange={setOwn} amount={left} />
        <Input label={t('loan.reason')} hint={t('parts.reasonHint')} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        {error ? <ErrorNote error={error} /> : null}
        <Button type="submit" className="w-full" busy={busy} disabled={chosen.length !== NEEDED || reason.trim().length < 3}>{t('common.confirm')}</Button>
      </form>
    </Sheet>
  )
}
