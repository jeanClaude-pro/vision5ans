import { CircleAlert, CircleCheck, ScrollText } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Card, Empty, ErrorNote, Loaded, More, PageTitle, Section } from '../../components/ui'
import { useHistory } from '../../lib/api'
import { formatDateTime, formatMoney } from '../../lib/format'
import type { Currency, Money, Person } from '../../lib/types'
import { useAction } from '../../lib/useAction'

interface Report { ok: boolean; transactions: number; problems: { check: string; currency: Currency; subject: string; expected: Money; actual: Money }[]; checkedAt: string }
interface Entry { id: string; action: string; actor: Person | null; meta: Record<string, unknown>; createdAt: string }

export function Control() {
  const { t } = useTranslation()
  const [report, setReport] = useState<Report | null>(null)
  const { run, busy, error } = useAction()
  const audit = useHistory<Entry>('/admin/audit')
  return (
    <div className="mx-auto max-w-3xl space-y-9">
      <div>
        <PageTitle title={t('nav.control')} />
        <Section title={t('control.books')} hint={t('control.booksHint')}>
          <Card>
            {report && (
              <div className="mb-5" role="status">
                <p className={`flex items-center gap-2 text-lg font-semibold ${report.ok ? 'text-positive' : 'text-danger'}`}>
                  {report.ok ? <CircleCheck className="size-6" aria-hidden /> : <CircleAlert className="size-6" aria-hidden />}
                  {report.ok ? t('control.ok') : t('control.ko', { count: report.problems.length })}
                </p>
                <p className="mt-1 text-sm text-muted">{t('control.okHint', { count: report.transactions })}, {formatDateTime(report.checkedAt)}</p>
                {report.problems.length > 0 && (
                  <ul className="mt-4 space-y-2 text-sm">{report.problems.map((p) => <li key={`${p.check}${p.subject}`} className="rounded-2xl bg-danger-tint p-3"><p className="font-semibold break-all">{p.check} · {p.subject}</p><p>{t('control.expected')} {formatMoney(p.expected, p.currency)} · {t('control.actual')} {formatMoney(p.actual, p.currency)}</p></li>)}</ul>
                )}
              </div>
            )}
            {error ? <div className="mb-4"><ErrorNote error={error} /></div> : null}
            <Button className="w-full sm:w-auto" busy={busy} onClick={() => void run<Report>('post', '/admin/integrity').then((r) => r && setReport(r.result))}>{t('control.run')}</Button>
          </Card>
        </Section>
      </div>
      <Section title={t('control.audit')} hint={t('control.auditHint')}>
        <Loaded query={audit}>
          {(items) => items.length === 0 ? <Empty icon={ScrollText} title={t('people.none')} /> : (
            <>
              <ul className="divide-y divide-line rounded-3xl border border-line bg-surface px-4">
                {items.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-3 text-[0.9375rem]">
                    <span className="min-w-0 break-words"><span className="font-medium">{t(`audit.${e.action}` as 'audit.LOGIN', { defaultValue: e.action })}</span>{typeof e.meta.reference === 'string' && <span className="text-muted"> · {e.meta.reference}</span>}</span>
                    <span className="text-[0.8125rem] text-muted">{e.actor?.fullName ?? t('control.system')} · {formatDateTime(e.createdAt)}</span>
                  </li>
                ))}
              </ul>
              <More query={audit} />
            </>
          )}
        </Loaded>
      </Section>
    </div>
  )
}
