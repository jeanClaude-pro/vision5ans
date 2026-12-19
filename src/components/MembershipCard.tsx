import { QRCodeSVG } from 'qrcode.react'
import { useTranslation } from 'react-i18next'
import { useApi } from '../lib/api'
import { formatDay } from '../lib/format'
import { useMe } from '../stores/session'
import { Mark } from './Brand'
import { Loaded, Skeleton } from './ui'

export function MembershipCard() {
  const { t } = useTranslation()
  const { organisation } = useMe()
  const query = useApi<{ fullName: string; reference: string; since: string; token: string }>('/partner/card')
  return (
    <Loaded query={query} skeleton={<Skeleton className="h-96" />}>
      {(c) => (
        <>
          <div className="mx-auto max-w-sm rounded-[1.75rem] bg-emerald-deep p-6 text-white">
            <div className="flex items-center gap-2.5 font-bold"><Mark className="size-8 rounded-lg ring-1 ring-white/25" />{organisation}</div>
            <div className="mx-auto my-6 w-fit rounded-2xl bg-white p-4"><QRCodeSVG value={c.token} size={176} level="M" fgColor="#064E3B" title={t('profile.card')} /></div>
            <p className="text-lg font-semibold">{c.fullName}</p>
            <div className="mt-1 flex items-baseline justify-between gap-3 text-sm"><span className="font-semibold text-gold">{c.reference}</span><span className="text-white/75">{t('profile.since', { date: formatDay(c.since) })}</span></div>
          </div>
          <p className="mx-auto mt-4 max-w-sm text-center text-sm text-muted">{t('profile.cardHint')}</p>
        </>
      )}
    </Loaded>
  )
}
