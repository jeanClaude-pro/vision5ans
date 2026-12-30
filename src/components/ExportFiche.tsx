import { FileSpreadsheet, FileText, ScrollText } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { download } from '../lib/api'
import { errorText } from '../lib/errors'
import { localDay } from '../lib/format'
import { Button, Input, Sheet } from './ui'

/** One's own record (`me`) or a member's. The files are made by the server, from the same figures as the screen. */
export function ExportFiche({ member, reference, onClose }: { member: string; reference: string; onClose: () => void }) {
  const { t } = useTranslation()
  const today = localDay()
  const [from, setFrom] = useState(`${today.slice(0, 4)}-01-01`)
  const [to, setTo] = useState(today)
  const [busy, setBusy] = useState<'fiche' | 'statement' | 'csv' | null>(null)
  const valid = Boolean(from && to && from <= to)
  const save = async (kind: 'fiche' | 'statement' | 'csv') => {
    setBusy(kind)
    try {
      if (kind === 'fiche') await download(`/fiche/${member}/fiche.pdf`, `fiche-${reference}.pdf`)
      else await download(`/fiche/${member}/statement.${kind === 'csv' ? 'csv' : 'pdf'}`, `releve-${reference}-${from}-${to}.${kind === 'csv' ? 'csv' : 'pdf'}`, { from, to })
    } catch (error) {
      toast.error(errorText(error))
    } finally {
      setBusy(null)
    }
  }
  return (
    <Sheet title={t('fiche.export')} onClose={onClose}>
      <div className="space-y-6">
        <div>
          <p className="mb-3 text-sm text-muted">{t('fiche.exportFull')}</p>
          <Button className="w-full" icon={FileText} busy={busy === 'fiche'} disabled={Boolean(busy)} onClick={() => void save('fiche')}>{t('fiche.pdf')}</Button>
        </div>
        <div className="space-y-4 border-t border-line pt-5">
          <p className="text-sm text-muted">{t('fiche.exportPeriod')}</p>
          <div className="grid grid-cols-2 gap-3">
            <Input label={t('common.from')} type="date" max={to || today} value={from} onChange={(e) => setFrom(e.target.value)} />
            <Input label={t('common.to')} type="date" min={from} max={today} value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Button variant="secondary" icon={ScrollText} busy={busy === 'statement'} disabled={!valid || Boolean(busy)} onClick={() => void save('statement')}>{t('fiche.statementPdf')}</Button>
            <Button variant="secondary" icon={FileSpreadsheet} busy={busy === 'csv'} disabled={!valid || Boolean(busy)} onClick={() => void save('csv')}>{t('fiche.csv')}</Button>
          </div>
        </div>
      </div>
    </Sheet>
  )
}
