import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Mark } from '../../components/Brand'
import { LanguageSwitch } from '../../components/LanguageSwitch'
import { OfflineBar } from '../../layouts/AppLayout'

export function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <div className="hidden flex-col justify-between bg-emerald-deep p-12 text-white lg:flex">
        <div className="flex items-center gap-3 text-xl font-bold"><Mark className="size-10 rounded-xl ring-1 ring-white/25" />Vision 5 Ans</div>
        <p className="max-w-lg text-[2.75rem] leading-[1.12] font-bold tracking-tight text-balance">{t('app.tagline')}</p>
        <span />
      </div>
      <div className="flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
        <OfflineBar />
        <div className="ml-auto w-full max-w-56 p-4"><LanguageSwitch /></div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-5 pb-16">
          <Mark className="mb-7 size-14 lg:hidden" />
          {children}
        </div>
      </div>
    </div>
  )
}
