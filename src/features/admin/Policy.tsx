import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Card, ErrorNote, Input, Loaded, PageTitle, Section, Segmented } from '../../components/ui'
import { useApi } from '../../lib/api'
import { formatDateTime, formatRate, parseAmount } from '../../lib/format'
import type { Currency, Frequency, LoanPolicy, Money, Person } from '../../lib/types'
import { useAction } from '../../lib/useAction'

type Version = LoanPolicy & { confirmedBy: Person | null; createdAt: string }
interface SettingsData { contributionFrequency: Frequency; contributionReminders: boolean; monthlyContribution: Record<Currency, Money | null> }

export function Policy() {
  const { t } = useTranslation()
  const policy = useApi<{ current: LoanPolicy | null; history: Version[] }>('/admin/policy')
  const settings = useApi<SettingsData>('/admin/settings')
  return (
    <div className="mx-auto max-w-2xl space-y-9">
      <div>
        <PageTitle title={t('policy.title')} />
        <Loaded query={policy}>
          {(d) => (
            <>
              <p className={`-mt-3 mb-5 text-[0.9375rem] ${d.current ? 'text-muted' : 'rounded-2xl bg-notice-tint px-4 py-3 font-medium text-notice'}`}>{d.current ? t('policy.intro') : t('policy.first')}</p>
              <PolicyForm key={d.current?.version ?? 0} current={d.current} />
              {d.history.length > 0 && (
                <Section title={t('policy.history')} className="mt-9">
                  <ul className="divide-y divide-line rounded-3xl border border-line bg-surface px-4">
                    {d.history.map((v) => (
                      <li key={v.version} className="py-3.5 text-[0.9375rem]">
                        <p className="font-medium">{t('policy.version', { version: v.version })} · {formatRate(v.rateBps)} ({formatRate(v.groupBps)} + {formatRate(v.companyBps)}) · {t(`policy.${v.interestRule}`)}</p>
                        <p className="text-[0.8125rem] text-muted">{t('policy.by', { name: v.confirmedBy?.fullName ?? '', date: formatDateTime(v.createdAt) })}</p>
                      </li>
                    ))}
                  </ul>
                </Section>
              )}
            </>
          )}
        </Loaded>
      </div>
      <Loaded query={settings}>{(s) => <MonthlyForm key={JSON.stringify(s)} current={s} />}</Loaded>
    </div>
  )
}

/** "2,5" → 250 basis points, without going through a decimal number. */
function toBps(text: string) {
  const match = /^(\d{1,2})(?:[.,](\d{1,2}))?$/.exec(text.trim())
  return match ? Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0')) : null
}
const fromBps = (bps: number) => String(bps / 100)

function PolicyForm({ current }: { current: LoanPolicy | null }) {
  const { t } = useTranslation()
  const { run, busy, error } = useAction()
  // The values from the project brief are proposed; nothing applies until they are confirmed here.
  const [group, setGroup] = useState(fromBps(current?.groupBps ?? 200))
  const [company, setCompany] = useState(fromBps(current?.companyBps ?? 50))
  const [rule, setRule] = useState(current?.interestRule ?? 'FULL_MONTH')
  const [term, setTerm] = useState(String(current?.maxTermMonths ?? 12))
  const [open, setOpen] = useState(String(current?.maxActiveLoans ?? 1))
  const [multiple, setMultiple] = useState(current?.savingsMultiple ? String(current.savingsMultiple) : '')
  const g = toBps(group)
  const c = toBps(company)
  const factor = multiple.trim() ? Number(multiple.replace(',', '.')) : null
  const valid = g !== null && c !== null && g + c > 0 && g <= 5000 && c <= 5000 && /^\d+$/.test(term) && +term >= 1 && +term <= 120 && /^\d+$/.test(open) && +open >= 1 && +open <= 10 && (factor === null || (factor >= 0.5 && factor <= 100))
  return (
    <Card>
      <form className="space-y-5" onSubmit={(e) => {
        e.preventDefault()
        void run('post', '/admin/policy', { expectedVersion: current?.version ?? 0, groupBps: g, companyBps: c, interestRule: rule, maxTermMonths: +term, maxActiveLoans: +open, savingsMultiple: factor }, t('policy.confirmed'))
      }}>
        <div className="grid items-end gap-4 sm:grid-cols-2">
          <Input label={t('policy.group')} inputMode="decimal" value={group} onChange={(e) => setGroup(e.target.value)} />
          <Input label={t('policy.company')} inputMode="decimal" value={company} onChange={(e) => setCompany(e.target.value)} />
        </div>
        {g !== null && c !== null && <p className="font-semibold">{t('policy.total', { rate: formatRate(g + c) })}</p>}
        <div>
          <Segmented label={t('policy.rule')} value={rule} onChange={setRule} options={[{ value: 'FULL_MONTH', label: t('policy.FULL_MONTH') }, { value: 'DAILY', label: t('policy.DAILY') }]} />
          <p className="mt-2 text-sm text-muted">{t(`policy.ruleHint${rule}`)}</p>
        </div>
        <div className="grid items-start gap-4 sm:grid-cols-3">
          <Input label={t('policy.maxTerm')} inputMode="numeric" value={term} onChange={(e) => setTerm(e.target.value)} />
          <Input label={t('policy.maxLoans')} inputMode="numeric" value={open} onChange={(e) => setOpen(e.target.value)} />
          <Input label={t('policy.multiple')} hint={t('policy.multipleHint')} inputMode="decimal" value={multiple} onChange={(e) => setMultiple(e.target.value)} />
        </div>
        <p className="text-sm text-muted">{t('policy.fixed')}</p>
        {!valid && <p role="alert" className="text-sm font-medium text-danger">{t('policy.bad')}</p>}
        {error ? <ErrorNote error={error} /> : null}
        <Button type="submit" className="w-full" busy={busy} disabled={!valid}>{t('policy.confirm')}</Button>
      </form>
    </Card>
  )
}

function MonthlyForm({ current }: { current: SettingsData }) {
  const { t } = useTranslation()
  const { run, busy, error } = useAction()
  const [frequency, setFrequency] = useState(current.contributionFrequency)
  const [reminders, setReminders] = useState(current.contributionReminders)
  const [usd, setUsd] = useState(current.monthlyContribution.USD ?? '')
  const [cdf, setCdf] = useState(current.monthlyContribution.CDF ?? '')
  const value = (text: string, c: Currency) => (text.trim() ? parseAmount(text, c) : null)
  const valid = (!usd.trim() || value(usd, 'USD')) && (!cdf.trim() || value(cdf, 'CDF'))
  return (
    <Section title={t('policy.monthly')} hint={t('policy.monthlyHint')}>
      <Card>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void run('put', '/admin/settings', { contributionFrequency: frequency, contributionReminders: reminders, monthlyContribution: { USD: value(usd, 'USD'), CDF: value(cdf, 'CDF') } }, t('common.saved')) }}>
          <Segmented label={t('policy.frequency')} value={frequency} onChange={setFrequency} options={(['MONTHLY', 'WEEKLY', 'VOLUNTARY'] as const).map((f) => ({ value: f, label: t(`policy.${f}`) }))} />
          {frequency !== 'VOLUNTARY' && <><div className="grid grid-cols-2 gap-4"><Input label={`${t('policy.expected')} USD`} inputMode="decimal" value={usd} onChange={(e) => setUsd(e.target.value)} /><Input label={`${t('policy.expected')} CDF`} inputMode="numeric" value={cdf} onChange={(e) => setCdf(e.target.value)} /></div>
          <label className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" className="size-6 shrink-0 accent-brand" checked={reminders} onChange={(e) => setReminders(e.target.checked)} /><span className="text-[0.9375rem]">{t('policy.reminders')}</span></label></>}
          {error ? <ErrorNote error={error} /> : null}
          <Button type="submit" variant="secondary" className="w-full" busy={busy} disabled={!valid}>{t('common.save')}</Button>
        </form>
      </Card>
    </Section>
  )
}
