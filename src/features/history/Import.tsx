import { Download, FileCheck, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ReasonSheet } from '../../components/MoneyFlow'
import { Button, Card, Empty, ErrorNote, Input, Loaded, More, PageTitle, Rows, Section, Segmented, Select } from '../../components/ui'
import { ApiError, download, refreshMoney, send, useApi, useHistory } from '../../lib/api'
import { errorText } from '../../lib/errors'
import { formatDateTime, formatMoney } from '../../lib/format'
import type { ImportKind, ImportPreview, PastImport, PastRecord, RecordStatus } from '../../lib/types'
import { useAction } from '../../lib/useAction'
import { batchName } from './batchName'
import { RecordList } from './shared'

const KINDS: ImportKind[] = ['CONTRIBUTION', 'LOAN', 'REPAYMENT']

/** Excel often saves accents in Windows-1252: read as UTF-8 first, and only then the other way. */
async function readText(file: File) {
  const bytes = await file.arrayBuffer()
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

export function HistoryImport() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const picker = useRef<HTMLInputElement>(null)
  const [kind, setKind] = useState<ImportKind>('CONTRIBUTION')
  const [file, setFile] = useState<{ name: string; csv: string } | null>(null)
  const [reason, setReason] = useState('')
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [checking, setChecking] = useState(false)
  const [problem, setProblem] = useState<unknown>(null)
  const { run, busy, error, clear } = useAction()
  const columns = useApi<{ required: string[]; optional: string[]; maxRows: number }>('/history/imports/columns', { kind })
  const reset = () => {
    setPreview(null)
    setProblem(null)
    clear()
  }
  const body = () => ({ kind, csv: file!.csv, fileName: file!.name, reason: reason.trim() })
  const check = async () => {
    setChecking(true)
    reset()
    try {
      setPreview(await send<ImportPreview>('post', '/history/imports/preview', body()))
    } catch (cause) {
      setProblem(cause)
    } finally {
      setChecking(false)
    }
  }
  const save = async () => {
    const done = await run<{ id: string }>('post', '/history/imports', body(), t('history.submitted'))
    if (done) void navigate(`/history/import/${done.result.id}`, { replace: true })
  }
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle title={t('history.importFile')} back="/history" />
      <div className="space-y-7">
        <Segmented label={t('history.what')} value={kind} onChange={(k) => { setKind(k); reset() }} options={KINDS.map((k) => ({ value: k, label: t(`history.fileKind.${k}`) }))} />
        <Card>
          <h2 className="font-semibold">1. {t('history.step.template')}</h2>
          <p className="mt-1 text-sm text-muted">{t('history.step.templateHint')}</p>
          {columns.data && (
            <dl className="mt-3 space-y-2 text-sm">
              <div><dt className="font-medium">{t('history.required')}</dt><dd className="mt-0.5 break-words text-muted">{columns.data.required.join(', ')}</dd></div>
              <div><dt className="font-medium">{t('history.optional')}</dt><dd className="mt-0.5 break-words text-muted">{columns.data.optional.join(', ')}</dd></div>
            </dl>
          )}
          <Button variant="secondary" icon={Download} className="mt-4" onClick={() => void download('/history/imports/template.csv', `${kind.toLowerCase()}.csv`, { kind }).catch((e: unknown) => toast.error(errorText(e)))}>{t('history.template')}</Button>
        </Card>
        <Card>
          <h2 className="font-semibold">2. {t('history.step.file')}</h2>
          <p className="mt-1 text-sm text-muted">{t('history.step.fileHint', { max: columns.data?.maxRows ?? 2000 })}</p>
          <input ref={picker} type="file" accept=".csv,text/csv" className="sr-only" aria-label={t('history.chooseFile')} onChange={(e) => {
            const chosen = e.target.files?.[0]
            e.target.value = ''
            if (!chosen) return
            reset()
            if (chosen.size > 900_000) return setProblem(new ApiError('PAYLOAD_TOO_LARGE'))
            void readText(chosen).then((csv) => setFile({ name: chosen.name.slice(0, 120), csv }))
          }} />
          <Button variant="secondary" icon={file ? FileCheck : Upload} className="mt-4 max-w-full" onClick={() => picker.current?.click()}><span className="truncate">{file?.name ?? t('history.chooseFile')}</span></Button>
          <div className="mt-5"><Input label={t('history.reason')} hint={t('history.reasonHint')} maxLength={300} value={reason} onChange={(e) => { setReason(e.target.value); setPreview(null) }} /></div>
          <Button className="mt-5 w-full" busy={checking} disabled={!file || reason.trim().length < 3} onClick={() => void check()}>{t('history.checkFile')}</Button>
        </Card>
        {problem ? <ErrorNote error={problem} /> : null}
        {preview && (
          <Card>
            <h2 className="font-semibold">3. {t('history.step.result')}</h2>
            <Rows className="mt-1" rows={[[t('history.linesRead'), preview.rows], [t('history.linesValid'), preview.valid], [t('history.linesWrong'), <span key="w" className={preview.errorCount ? 'text-danger' : undefined}>{preview.errorCount}</span>], [t('history.fileTotal'), formatMoney(preview.total, 'USD')]]} />
            {preview.errors.length > 0 && (
              <ul className="mt-3 max-h-80 divide-y divide-line overflow-y-auto rounded-2xl border border-line text-sm" aria-label={t('history.linesWrong')}>
                {preview.errors.map((e, i) => <li key={i} className="px-4 py-2.5"><b>{t('history.line', { row: e.row })}</b>{e.column && <span className="text-muted"> · {e.column}</span>}<span className="block text-danger">{errorText(new ApiError(e.code, e.details))}</span></li>)}
              </ul>
            )}
            {preview.already && <div className="mt-4"><ErrorNote error={new ApiError('IMPORT_ALREADY_LOADED')} /></div>}
            {error ? <div className="mt-4"><ErrorNote error={error} /></div> : null}
            <p className="mt-4 text-sm text-muted">{t(preview.errorCount ? 'history.fixFile' : 'history.approvalNote')}</p>
            <Button className="mt-4 w-full" busy={busy} disabled={preview.errorCount > 0 || preview.already || preview.valid === 0} onClick={() => void save()}>{t('history.submit')}</Button>
          </Card>
        )}
      </div>
    </div>
  )
}

/** One file: how many of its lines are approved, and the approval of the rest, a few lines at a time. */
export function HistoryBatch() {
  const { t } = useTranslation()
  const { id } = useParams()
  const query = useApi<PastImport>(`/history/imports/${id}`)
  const [show, setShow] = useState<'' | RecordStatus | 'FAILED'>('')
  const records = useHistory<PastRecord>('/history/records', { importId: id, limit: 25, ...(show === 'FAILED' ? { failed: '1' } : show ? { status: show } : {}) })
  const [progress, setProgress] = useState<{ done: number; failed: number; total: number } | null>(null)
  const [problem, setProblem] = useState<unknown>(null)
  const [rejecting, setRejecting] = useState(false)
  const { run, busy, error, clear } = useAction()

  /** Each call posts a few lines for good. If one is lost, starting again takes only what still waits. */
  const approveAll = async (total: number) => {
    setProblem(null)
    let after = 0
    const sum = { done: 0, failed: 0, total }
    setProgress(sum)
    try {
      for (;;) {
        const r = await send<{ approved: number; failed: number; last: number; remaining: number }>('post', `/history/imports/${id}/approve`, { after })
        after = r.last
        sum.done += r.approved
        sum.failed += r.failed
        setProgress({ ...sum })
        if (r.remaining === 0) break
      }
      toast.success(t('history.batchDone', { count: sum.done }))
    } catch (cause) {
      if (!(cause instanceof ApiError && cause.code === 'CANCELLED')) setProblem(cause)
    } finally {
      setProgress(null)
      void refreshMoney()
    }
  }
  return (
    <div className="mx-auto max-w-2xl">
      <Loaded query={query}>
        {(b) => (
          <>
            <PageTitle title={batchName(b, t)} back="/history" />
            <div className="space-y-6">
              <Card>
                <Rows rows={[
                  [t('ops.type'), t(`history.fileKind.${b.kind}`)], b.months && [t('months.members'), b.months.members], [t(b.months ? 'months.count' : 'history.linesRead'), b.rows], [t(b.months ? 'months.total' : 'history.fileTotal'), formatMoney(b.total, 'USD')],
                  [t('history.prepared'), <>{b.preparedBy?.fullName ?? '–'}<span className="block text-[0.8125rem] font-normal text-muted">{formatDateTime(b.createdAt)}</span></>],
                  [t('history.status.PENDING'), b.counts.pending], [t('history.status.APPROVED'), b.counts.approved],
                  b.counts.rejected + b.counts.cancelled > 0 && [t('history.notTaken'), b.counts.rejected + b.counts.cancelled], b.counts.reversed > 0 && [t('history.status.REVERSED'), b.counts.reversed],
                ]} />
              </Card>
              {b.counts.failed > 0 && <p role="status" className="rounded-2xl bg-danger-tint px-4 py-3 text-sm font-medium text-danger">{t('history.batchFailed', { count: b.counts.failed })}</p>}
              {progress && (
                <div role="status">
                  <div className="h-2.5 overflow-hidden rounded-full bg-sunken"><div className="h-full rounded-full bg-emerald-bright transition-all" style={{ width: `${Math.round(((progress.done + progress.failed) / progress.total) * 100)}%` }} /></div>
                  <p className="mt-2 text-sm text-muted">{t('history.batchProgress', { done: progress.done + progress.failed, total: progress.total })}</p>
                </div>
              )}
              {problem || (error && !rejecting) ? <ErrorNote error={problem ?? error} /> : null}
              {b.can.decide && (
                <div className="flex gap-3">
                  <Button variant="secondary" disabled={Boolean(progress)} onClick={() => { clear(); setRejecting(true) }}>{t('review.reject')}</Button>
                  <Button className="flex-1" busy={Boolean(progress)} onClick={() => void approveAll(b.counts.pending)}>{t('history.approveAll', { count: b.counts.pending })}</Button>
                </div>
              )}
              {b.can.cancel && <><p className="rounded-2xl bg-sunken px-4 py-3 text-sm text-muted">{t('history.waitOther')}</p><Button variant="secondary" className="w-full" busy={busy} onClick={() => void run('post', `/history/imports/${id}/cancel`, {}, t('history.did.cancel'))}>{t('history.withdraw')}</Button></>}
              <Section title={t(b.months ? 'months.detail' : 'history.content')}>
                <div className="mb-4"><Select label={t('history.state')} value={show} onChange={(e) => setShow(e.target.value as typeof show)}><option value="">{t('common.all')}</option><option value="FAILED">{t('history.failed')}</option>{(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'REVERSED'] as const).map((s) => <option key={s} value={s}>{t(`history.status.${s}`)}</option>)}</Select></div>
                <Loaded query={records}>{(items) => items.length === 0 ? <Empty icon={FileCheck} title={t('history.none')} /> : <><RecordList items={items} /><More query={records} /></>}</Loaded>
              </Section>
            </div>
            {rejecting && <ReasonSheet title={t('history.rejectFile')} confirm={t('review.reject')} busy={busy} error={error ? <ErrorNote error={error} /> : null} onClose={() => { setRejecting(false); clear() }}
              onSubmit={(reason) => void run('post', `/history/imports/${id}/reject`, { reason }, t('history.did.reject')).then((ok) => ok && setRejecting(false))} />}
          </>
        )}
      </Loaded>
    </div>
  )
}
