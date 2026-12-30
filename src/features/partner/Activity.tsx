import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Operations } from '../../components/Operations'
import { PageTitle, Segmented } from '../../components/ui'
import { Timeline } from './Timeline'

export function PartnerActivity() {
  const { t } = useTranslation()
  const [view, setView] = useState<'story' | 'payments'>('story')
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title={t('nav.activity')} />
      <div className="mb-6"><Segmented showLabel={false} label={t('nav.activity')} value={view} onChange={setView} options={[{ value: 'story', label: t('activity.story') }, { value: 'payments', label: t('activity.payments') }]} /></div>
      {view === 'story' ? <Timeline /> : <Operations url="/partner/operations" types={['CONTRIBUTION', 'REPAYMENT', 'DISBURSEMENT', 'INTEREST', 'REVERSAL']} />}
    </div>
  )
}
