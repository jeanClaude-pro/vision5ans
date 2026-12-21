import { useTranslation } from 'react-i18next'
import { Languages } from 'lucide-react'
import { send } from '../lib/api'
import type { Me } from '../lib/types'
import { useSession } from '../stores/session'
import { Segmented } from './ui'

function useLanguage() {
  const { i18n } = useTranslation()
  const change = (language: 'fr' | 'en') => {
    void i18n.changeLanguage(language)
    // Also saved on the account, because receipts and statements are written on the server.
    if (useSession.getState().me) {
      void send<Me>('patch', '/auth/me', { language }).then((me) => useSession.setState({ me })).catch(() => undefined)
    }
  }
  return { language: (i18n.language === 'en' ? 'en' : 'fr') as 'fr' | 'en', change }
}
export function LanguageSwitch({ showLabel = false }: { showLabel?: boolean }) {
  const { t } = useTranslation()
  const { language, change } = useLanguage()
  return <Segmented label={t('profile.language')} showLabel={showLabel} value={language} onChange={change} options={[{ value: 'fr', label: 'Français' }, { value: 'en', label: 'English' }]} />
}

/** A small, always-visible language control for the signed-in app shell. */
export function CompactLanguageSwitch() {
  const { t } = useTranslation()
  const { language, change } = useLanguage()
  const next = language === 'fr' ? 'en' : 'fr'
  return (
    <button
      type="button"
      title={t('profile.language')}
      aria-label={`${t('profile.language')}: ${language.toUpperCase()}`}
      onClick={() => change(next)}
      className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line/80 bg-surface/80 px-3 text-xs font-bold tracking-wide text-muted shadow-sm backdrop-blur transition hover:border-brand/30 hover:bg-tint hover:text-brand active:scale-95"
    >
      <Languages className="size-4" aria-hidden />
      {language.toUpperCase()}
    </button>
  )
}
