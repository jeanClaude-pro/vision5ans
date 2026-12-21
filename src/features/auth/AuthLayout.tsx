import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Mark } from '../../components/Brand'
import { LanguageSwitch } from '../../components/LanguageSwitch'
import { OfflineBar } from '../../layouts/AppLayout'

export function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="auth-shell grid min-h-dvh lg:grid-cols-[minmax(26rem,1.08fr)_minmax(26rem,0.92fr)]">
      <div className="auth-hero relative hidden flex-col justify-between overflow-hidden bg-emerald-deep p-10 text-white lg:flex xl:p-14">
        <div className="auth-orb auth-orb-one" /><div className="auth-orb auth-orb-two" />
        <div className="relative flex items-center gap-3 text-xl font-extrabold"><Mark className="size-11 rounded-xl ring-1 ring-white/25 shadow-xl" />Vision 5 Ans</div>
        <div className="relative max-w-xl">
          <span className="mb-6 inline-flex rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-bold tracking-[0.16em] text-emerald-100 uppercase backdrop-blur">{t('app.promise')}</span>
          <p className="text-[clamp(2.75rem,4vw,4.5rem)] leading-[1.04] font-extrabold tracking-[-0.045em] text-balance">{t('app.tagline')}</p>
        </div>
        <p className="relative max-w-sm text-sm leading-relaxed text-emerald-100/80">Vision 5 Ans · {t('app.trust')}</p>
      </div>
      <div className="auth-panel flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
        <OfflineBar />
        <div className="ml-auto w-full max-w-56 p-4 sm:p-6"><LanguageSwitch /></div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 pb-16 sm:px-8 lg:pb-24">
          <Mark className="mb-7 size-14 shadow-lg lg:hidden" />
          <div className="auth-card">{children}</div>
        </div>
      </div>
    </div>
  )
}
