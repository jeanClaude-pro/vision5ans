import { CalendarCheck, ChevronRight, FileSpreadsheet, HandCoins, History as HistoryIcon, Plus, UsersRound } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Button, Card, Empty, ErrorNote, Input, Loaded, More, PageTitle, Rows, Section, Select, Sheet } from '../../components/ui'
import { useApi, useHistory } from '../../lib/api'
import { formatDay, formatMoney, isZero, localDay } from '../../lib/format'
import type { HistoryStatus, PastImport, PastRecord, RecordKind, RecordStatus } from '../../lib/types'
import { useAction } from '../../lib/useAction'
import { useMe } from '../../stores/session'
import { batchName } from './batchName'
import { RecordList } from './shared'

const STATUS: RecordStatus[] = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'REVERSED']
const KINDS: RecordKind[] = ['CONTRIBUTION', 'LOAN', 'REPAYMENT', 'OPENING_SAVINGS', 'OPENING_CASH']

/** What happened before the app: where the take-over stands, what waits for approval, and how to add to it. */
export function HistoryHome() {
  const { t } = useTranslation()
  const { user } = useMe()
  const boss = user.role === 'SUPERADMIN'
  const [status, setStatus] = useState<string>('PENDING')
  const [kind, setKind] = useState('')
  const [cutover, setCutover] = useState(false)
  const state = useApi<HistoryStatus>('/history/status')
  const records = useHistory<PastRecord>('/history/records', { limit: 20, ...(status ? { status } : {}), ...(kind ? { kind } : {}) })
  const imports = useHistory<PastImport>('/history/imports', { limit: 5 })
  return (
    <>
      <PageTitle title={t('history.title')} />
      <p className="-mt-3 mb-6 max-w-prose text-[0.9375rem] text-muted">{t(boss ? 'history.introBoss' : 'history.introAdmin')}</p>
      <Loaded query={state}>
        {(s) => (
          <div className="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
            <div className="min-w-0 space-y-7">
              {!s.cutoverOn ? (
                <Card className="border-notice/30 bg-notice-tint">
                  <p className="flex items-center gap-2 font-semibold text-notice"><CalendarCheck className="size-5 shrink-0" aria-hidden />{t('history.noCutover')}</p>
                  <p className="mt-2 text-[0.9375rem]">{t(boss ? 'history.noCutoverBoss' : 'history.noCutoverAdmin')}</p>
                  {boss && <Button className="mt-4" onClick={() => setCutover(true)}>{t('history.setCutover')}</Button>}
                </Card>
              ) : (
                <Section title={t('history.howToAdd')}>
                  <ul className="space-y-3">
                    {([['/history/debts', 'debts', HandCoins], ['/history/months', 'months', UsersRound], ['/history/new', 'one', Plus], ['/history/import', 'file', FileSpreadsheet]] as const).map(([to, key, Icon]) => (
                      <li key={to}><Link to={to} className="flex items-center gap-4 rounded-3xl border border-line bg-surface p-4 shadow-card transition hover:border-brand/40">
                        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-tint text-brand"><Icon className="size-5" aria-hidden /></span>
                        <span className="min-w-0 flex-1"><span className="block font-semibold">{t(`history.way.${key}`)}</span><span className="block text-sm text-muted">{t(`history.way.${key}Hint`)}</span></span>
                        <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden /></Link></li>
                    ))}
                  </ul>
                </Section>
              )}
              <Section title={t('history.records')}>
                <div className="mb-4 grid grid-cols-2 gap-3">
                  <Select label={t('history.state')} value={status} onChange={(e) => setStatus(e.target.value)}><option value="">{t('common.all')}</option>{STATUS.map((x) => <option key={x} value={x}>{t(`history.status.${x}`)}</option>)}</Select>
                  <Select label={t('ops.type')} value={kind} onChange={(e) => setKind(e.target.value)}><option value="">{t('common.all')}</option>{KINDS.map((x) => <option key={x} value={x}>{t(`history.kind.${x}`)}</option>)}</Select>
                </div>
                <Loaded query={records}>
                  {(items) => items.length === 0 ? <Empty icon={HistoryIcon} title={t('history.none')} hint={t('history.noneHint')} /> : <><RecordList items={items} /><More query={records} /></>}
                </Loaded>
              </Section>
            </div>
            <div className="min-w-0 space-y-6">
              {s.cutoverOn && (
                <Card>
                  <h2 className="font-semibold">{t('history.balance')}</h2>
                  <Rows className="mt-1" rows={[
                    [t('history.cutover'), formatDay(s.cutoverOn)],
                    [t('history.waiting'), s.waiting],
                    [t('history.expectedCash'), formatMoney(s.expectedCash, 'USD')],
                    [t('history.countedCash'), formatMoney(s.countedCash, 'USD')],
                    [t('history.difference'), <b key="d" className={isZero(s.difference) ? 'text-positive' : 'text-danger'}>{formatMoney(s.difference, 'USD')}</b>],
                  ]} />
                  <p className="mt-2 text-sm text-muted">{t(isZero(s.difference) ? 'history.balanced' : 'history.differenceHint')}</p>
                  {boss && <Button variant="secondary" className="mt-4 w-full" onClick={() => setCutover(true)}>{t('history.changeCutover')}</Button>}
                </Card>
              )}
              {imports.data && imports.data.length > 0 && (
                <Section title={t('history.files')}>
                  <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
                    {imports.data.map((b) => (
                      <li key={b.id}>
                        <Link to={`/history/import/${b.id}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-sunken/60 focus-visible:-outline-offset-2">
                          <span className="min-w-0 flex-1"><span className="block truncate font-medium">{batchName(b, t)}</span><span className="block text-[0.8125rem] text-muted">{t('history.lines', { count: b.rows })} · {formatMoney(b.total, 'USD')}{b.counts.pending > 0 && ` · ${t('history.stillWaiting', { count: b.counts.pending })}`}</span></span>
                          <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <More query={imports} />
                </Section>
              )}
            </div>
            {cutover && <CutoverSheet current={s.cutoverOn} onClose={() => setCutover(false)} />}
          </div>
        )}
      </Loaded>
    </>
  )
}

function CutoverSheet({ current, onClose }: { current: string | null; onClose: () => void }) {
  const { t } = useTranslation()
  const [day, setDay] = useState(current ?? '')
  const { run, busy, error } = useAction()
  return (
    <Sheet title={t('history.cutover')} onClose={onClose} locked={busy}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void run('put', '/history/cutover', { day }, t('history.cutoverSaved')).then((ok) => ok && onClose()) }}>
        <p className="text-[0.9375rem] text-muted">{t('history.cutoverHint')}</p>
        <Input label={t('history.cutoverDay')} type="date" max={localDay()} value={day} onChange={(e) => setDay(e.target.value)} />
        {error ? <ErrorNote error={error} /> : null}
        <Button type="submit" className="w-full" busy={busy} disabled={!day || day === current}>{t('common.confirm')}</Button>
      </form>
    </Sheet>
  )
}
