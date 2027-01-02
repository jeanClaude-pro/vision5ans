import { useTranslation } from 'react-i18next'
import { Section, SectionLink } from '../../components/ui'
import { useApi } from '../../lib/api'
import type { Announcement, Slice } from '../../lib/types'
import { AnnouncementCard } from './AnnouncementCard'

const RECENT_MS = 30 * 86_400_000

/** The newest announcement on the home page, while it is still news. */
export function LatestNews({ className }: { className?: string }) {
  const { t } = useTranslation()
  const { data, dataUpdatedAt } = useApi<Slice<Announcement>>('/announcements', { limit: 1 })
  const latest = data?.items[0]
  if (!latest || dataUpdatedAt - new Date(latest.createdAt).getTime() > RECENT_MS) return null
  return <Section title={t('news.page')} action={<SectionLink to="/announcements">{t('common.seeAll')}</SectionLink>} className={className ?? ''}><AnnouncementCard item={latest} /></Section>
}
