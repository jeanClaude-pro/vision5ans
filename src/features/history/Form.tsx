import { CircleCheck, Plus, Search, Trash2 } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button, Card, ErrorNote, IconButton, Input, Loaded, PageTitle, Rows, Section, Select } from '../../components/ui'
import { ApiError, send, useApi } from '../../lib/api'
import { errorText } from '../../lib/errors'
import { addDaysTo, formatDay, formatMoney, isZero, parseAmount } from '../../lib/format'
import type { Fiche, FicheLoan, HistoryStatus, Impact, Method, Page, RecordKind } from '../../lib/types'
import { useAction } from '../../lib/useAction'
import { useMe } from '../../stores/session'
import { ImpactCard, MissingNote } from './Record'

interface Member { id: string; fullName: string; reference: string }
interface PreviewResult { impact: Impact; missing: string[]; duplicate: boolean }
interface Draft {
  loanId: string; occurredOn: string; amount: string; period: string; method: '' | Method; originalRef: string; evidence: string; note: string; reason: string
  dueOn: string; rate: string; interest: string; interestPaid: string; interestPaidOn: string; companyInterestDue: string; repaidUndated: string
}
interface Line { key: number; on: string; amount: string; originalRef: string }

const EMPTY: Draft = {
  loanId: '', occurredOn: '', amount: '', period: '', method: '', originalRef: '', evidence: '', note: '', reason: '',
  dueOn: '', rate: '', interest: '', interestPaid: '', interestPaidOn: '', companyInterestDue: '', repaidUndated: '',
}
const FOR_MEMBER: RecordKind[] = ['CONTRIBUTION', 'LOAN', 'REPAYMENT', 'OPENING_SAVINGS']
const METHODS: Method[] = ['CASH', 'MOBILE_MONEY', 'BANK']
const MONEY = ['interest', 'interestPaid', 'companyInterestDue', 'repaidUndated'] as const
/** "2,5" → 250. Null when it is not a rate. */
const rateBps = (text: string) => (/^\d{1,3}([.,]\d{1,2})?$/.test(text.trim()) ? Math.round(Number(text.trim().replace(',', '.')) * 100) : null)

export function HistoryForm() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const preset = params.get('member')
  const status = useApi<HistoryStatus>('/history/status')
  const fiche = useApi<Fiche>(preset ? `/fiche/${preset}` : null)
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title={t('history.add')} back={preset ? `/fiche/${preset}` : '/history'} />
      <Loaded query={status}>
        {(s) => !s.cutoverOn ? <ErrorNote error={new ApiError('CUTOVER_MISSING')} />
          : preset ? <Loaded query={fiche}>{(f) => <Editor cutover={s.cutoverOn!} preset={f.member} />}</Loaded> : <Editor cutover={s.cutoverOn} />}
      </Loaded>
    </div>
  )
}

function Editor({ cutover, preset }: { cutover: string; preset?: Member }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [kind, setKind] = useState<RecordKind>('CONTRIBUTION')
  const [member, setMember] = useState<Member | null>(preset ?? null)
  const [v, setV] = useState<Draft>(EMPTY)
  const [lines, setLines] = useState<Line[]>([])
  const [review, setReview] = useState<{ body: Record<string, unknown>; result: PreviewResult } | null>(null)
  const [sure, setSure] = useState(false)
  const [checking, setChecking] = useState(false)
  const [problem, setProblem] = useState<unknown>(null)
  const { run, busy, error, clear } = useAction()
  const latest = addDaysTo(cutover, -1)
  const set = (field: keyof Draft) => (e: { target: { value: string } }) => setV({ ...v, [field]: e.target.value })
  const loans = useApi<Page<FicheLoan>>(kind === 'REPAYMENT' && member ? `/fiche/${member.id}/loans` : null, { limit: 100 })
  const old = loans.data?.items.filter((l) => l.origin === 'HISTORICAL' && l.status === 'ACTIVE') ?? []

  const bad = (text: string) => (text.trim() && !parseAmount(text, 'USD') && !isZero(text.trim().replace(',', '.')) ? t('pay.badAmount') : undefined)
  const amount = parseAmount(v.amount, 'USD')
  const rate = v.rate.trim() ? rateBps(v.rate) : undefined
  const numbersOk = kind !== 'LOAN' || (MONEY.every((k) => !bad(v[k])) && rate !== null && lines.every((l) => l.on && parseAmount(l.amount, 'USD')))
  const ready = Boolean(amount && v.occurredOn && v.occurredOn <= latest && v.reason.trim().length >= 3 && numbersOk && (kind === 'OPENING_CASH' ? v.method : member) && (kind !== 'REPAYMENT' || (v.loanId && !bad(v.interest))))

  /** Only what was typed is sent: an empty field stays unknown, it never becomes a zero. */
  const build = () => {
    const text = (k: keyof Draft) => (v[k].trim() ? { [k]: v[k].trim() } : {})
    const money = (k: (typeof MONEY)[number]) => (v[k].trim() ? { [k]: parseAmount(v[k], 'USD') ?? '0' } : {})
    return {
      kind, occurredOn: v.occurredOn, amount, reason: v.reason.trim(), ...text('method'), ...text('originalRef'), ...text('evidence'), ...text('note'),
      ...(kind === 'REPAYMENT' ? { loanId: v.loanId, ...money('interest') } : kind !== 'OPENING_CASH' ? { memberId: member!.id } : {}),
      ...(kind === 'CONTRIBUTION' ? text('period') : {}),
      ...(kind === 'LOAN' ? {
        ...text('dueOn'), ...(rate !== undefined ? { rateBps: rate } : {}), ...money('interest'), ...money('interestPaid'), ...text('interestPaidOn'), ...money('companyInterestDue'), ...money('repaidUndated'),
        ...(lines.length ? { repayments: lines.map((l) => ({ on: l.on, amount: parseAmount(l.amount, 'USD'), ...(l.originalRef.trim() ? { originalRef: l.originalRef.trim() } : {}) })) } : {}),
      } : {}),
    }
  }
  const check = async () => {
    const body = build()
    setChecking(true)
    setProblem(null)
    try {
      setReview({ body, result: await send<PreviewResult>('post', '/history/preview', body) })
      window.scrollTo({ top: 0 })
    } catch (cause) {
      setProblem(cause)
    } finally {
      setChecking(false)
    }
  }
  const save = async () => {
    const done = await run<{ id: string }>('post', '/history/records', { ...review!.body, ...(sure ? { allowDuplicate: true } : {}) }, t('history.submitted'))
    if (done) void navigate(`/history/${done.result.id}`, { replace: true })
  }

  if (review) {
    const { impact, missing, duplicate } = review.result
    const single = kind === 'OPENING_SAVINGS' || kind === 'OPENING_CASH'
    return (
      <div className="space-y-5">
        <Card>
          <p className="text-sm text-muted">{t(`history.kind.${kind}`)}</p>
          <p className="money mt-1 text-4xl font-bold tracking-tight">{formatMoney(amount!, 'USD')}</p>
          <Rows className="mt-3" rows={[member && kind !== 'OPENING_CASH' && [t('operation.partner'), `${member.fullName}, ${member.reference}`], [t('history.occurredOn'), formatDay(v.occurredOn)], [t('history.reason'), v.reason]]} />
        </Card>
        <ImpactCard impact={impact} />
        <MissingNote facts={missing} />
        {duplicate && (
          <div className="space-y-3 rounded-2xl bg-notice-tint px-4 py-3 text-sm text-notice">
            <p className="font-medium">{errorText(new ApiError('POSSIBLE_DUPLICATE'))}</p>
            {!single && <label className="flex items-start gap-3"><input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-brand" checked={sure} onChange={(e) => setSure(e.target.checked)} /><span>{t('history.notDuplicate')}</span></label>}
          </div>
        )}
        <p className="rounded-2xl bg-sunken px-4 py-3 text-sm text-muted">{t('history.approvalNote')}</p>
        {error ? <ErrorNote error={error} /> : null}
        <div className="flex gap-3">
          <Button variant="secondary" disabled={busy} onClick={() => { setReview(null); setSure(false); clear() }}>{t('common.back')}</Button>
          <Button className="flex-1" busy={busy} disabled={duplicate && !sure} onClick={() => void save()}>{t('history.submit')}</Button>
        </div>
      </div>
    )
  }

  const money = (field: (typeof MONEY)[number], label: string, hint?: string) => <Input label={label} hint={hint} inputMode="decimal" placeholder={t('fiche.unknown')} value={v[field]} error={bad(v[field])} onChange={set(field)} />
  return (
    <form className="space-y-7" onSubmit={(e) => { e.preventDefault(); void check() }}>
      <Select label={t('history.what')} hint={t(`history.kindHint.${kind}`)} value={kind} onChange={(e) => { setKind(e.target.value as RecordKind); setProblem(null) }}>
        {(preset ? FOR_MEMBER : [...FOR_MEMBER, 'OPENING_CASH' as const]).map((k) => <option key={k} value={k}>{t(`history.kind.${k}`)}</option>)}
      </Select>
      {kind !== 'OPENING_CASH' && (member
        ? <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3"><CircleCheck className="size-5 shrink-0 text-brand" aria-hidden /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{member.fullName}</span><span className="block text-[0.8125rem] text-muted">{member.reference}</span></span>
          {!preset && <button type="button" className="rounded-lg px-2 py-2 text-sm font-semibold text-brand hover:underline" onClick={() => { setMember(null); setV({ ...v, loanId: '' }) }}>{t('history.changeMember')}</button>}</div>
        : <MemberPicker onPick={setMember} />)}
      {kind === 'REPAYMENT' && member && (
        <Loaded query={loans}>
          {() => old.length === 0 ? <p className="rounded-2xl bg-notice-tint px-4 py-3 text-sm text-notice">{t('history.noOldLoan')}</p> : (
            <Select label={t('loan.title')} value={v.loanId} onChange={set('loanId')}><option value="">{t('history.chooseLoan')}</option>{old.map((l) => <option key={l.id} value={l.id}>{l.reference} · {formatMoney(l.principalOutstanding, 'USD')}</option>)}</Select>
          )}
        </Loaded>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label={t(kind === 'LOAN' ? 'loan.borrowed' : kind === 'REPAYMENT' ? 'history.principalRepaid' : 'common.amount')} inputMode="decimal" placeholder="0" value={v.amount} error={bad(v.amount)} onChange={set('amount')} />
        <Input label={t(kind === 'LOAN' ? 'loan.since' : kind === 'OPENING_SAVINGS' || kind === 'OPENING_CASH' ? 'history.balanceOn' : 'history.occurredOn')} type="date" min="1990-01-02" max={latest} hint={t('history.beforeCutover', { date: formatDay(cutover) })} value={v.occurredOn} onChange={set('occurredOn')} />
        {kind === 'CONTRIBUTION' && <Input label={t('history.period')} type="month" hint={t('history.periodHint')} max={latest.slice(0, 7)} value={v.period} onChange={set('period')} />}
        {kind === 'REPAYMENT' && money('interest', t('history.interestWith'), t('history.interestWithHint'))}
        <Select label={t('method.label')} value={v.method} onChange={set('method')}><option value="">{kind === 'OPENING_CASH' ? t('history.chooseMethod') : t('method.UNKNOWN')}</option>{METHODS.map((m) => <option key={m} value={m}>{t(`method.${m}`)}</option>)}</Select>
      </div>
      {kind === 'LOAN' && (
        <Section title={t('history.loanTerms')} hint={t('history.loanTermsHint')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t('loan.deadline')} type="date" min={v.occurredOn || undefined} value={v.dueOn} onChange={set('dueOn')} />
            <Input label={t('history.ratePercent')} inputMode="decimal" placeholder={t('fiche.unknown')} value={v.rate} error={rate === null ? t('history.badRate') : undefined} onChange={set('rate')} />
            {money('interest', t('loan.interestTotal'), t('history.interestHint'))}
            {money('interestPaid', t('history.interestPaid'))}
            <Input label={t('history.interestPaidOn')} type="date" min={v.occurredOn || undefined} max={latest} value={v.interestPaidOn} onChange={set('interestPaidOn')} />
            {money('companyInterestDue', t('history.companyShare'), t('history.companyShareHint'))}
          </div>
        </Section>
      )}
      {kind === 'LOAN' && (
        <Section title={t('history.repayments')} hint={t('history.repaymentsHint')}>
          <div className="space-y-3">
            {lines.map((l, i) => {
              const change = (patch: Partial<Line>) => setLines(lines.map((x) => (x.key === l.key ? { ...x, ...patch } : x)))
              return (
                <div key={l.key} role="group" aria-label={t('history.repaymentN', { n: i + 1 })} className="grid grid-cols-[1.45fr_1fr_auto] items-end gap-2 rounded-2xl border border-line p-3">
                  <Input label={t('operation.date')} type="date" min={v.occurredOn || undefined} max={latest} value={l.on} onChange={(e) => change({ on: e.target.value })} />
                  <Input label={t('operation.principal')} inputMode="decimal" value={l.amount} onChange={(e) => change({ amount: e.target.value })} />
                  <IconButton label={t('history.removeLine')} icon={Trash2} className="text-danger" onClick={() => setLines(lines.filter((x) => x.key !== l.key))} />
                </div>
              )
            })}
            <Button variant="secondary" icon={Plus} onClick={() => setLines([...lines, { key: Date.now(), on: '', amount: '', originalRef: '' }])}>{t('history.addRepayment')}</Button>
            {money('repaidUndated', t('history.repaidUndated'), t('history.repaidUndatedHint'))}
          </div>
        </Section>
      )}
      <Section title={t('history.proof')}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={t('history.originalRef')} hint={t('history.originalRefHint')} maxLength={60} value={v.originalRef} onChange={set('originalRef')} />
          <Input label={t('history.evidence')} hint={t('history.evidenceHint')} maxLength={300} value={v.evidence} onChange={set('evidence')} />
          <Input label={t('history.note')} maxLength={300} value={v.note} onChange={set('note')} />
          <Input label={t('history.reason')} hint={t('history.reasonHint')} maxLength={300} value={v.reason} onChange={set('reason')} />
        </div>
      </Section>
      {problem ? <ErrorNote error={problem} /> : null}
      <Button type="submit" className="w-full" busy={checking} disabled={!ready}>{t('history.check')}</Button>
    </form>
  )
}

/** Finds any member but oneself: nobody writes their own past. */
function MemberPicker({ onPick }: { onPick: (m: Member) => void }): ReactNode {
  const { t } = useTranslation()
  const { user } = useMe()
  const [text, setText] = useState('')
  const [search, setSearch] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), 250)
    return () => clearTimeout(timer)
  }, [text])
  const query = useApi<Page<Member>>(search.length < 2 ? null : user.role === 'ADMIN' ? '/collect/partners' : '/admin/users', { search, limit: 8 })
  const found = query.data?.items.filter((m) => m.id !== user.id)
  return (
    <div>
      <div className="relative">
        <Input label={t('history.member')} type="search" placeholder={t('collect.searchHint')} className="pl-11" value={text} onChange={(e) => setText(e.target.value)} />
        <Search className="pointer-events-none absolute bottom-3.5 left-4 size-5 text-muted" aria-hidden />
      </div>
      {found && (found.length === 0 ? <p className="mt-2 px-1 text-sm text-muted">{t('collect.none')}</p> : (
        <ul className="mt-2 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {found.map((m) => <li key={m.id}><button type="button" className="w-full px-4 py-3 text-left hover:bg-sunken/60" onClick={() => onPick(m)}><span className="block font-medium">{m.fullName}</span><span className="block text-[0.8125rem] text-muted">{m.reference}</span></button></li>)}
        </ul>
      ))}
    </div>
  )
}
