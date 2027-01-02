import { Timer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { IDLE_MS, idleFor, shouldTell, touch, WARN_MS } from '../lib/activity'
import { closeIdle, send } from '../lib/api'
import { Button, Sheet } from './ui'

const SIGNS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const

/** Signs out after ten minutes without a touch, in every tab, and says so one minute before. */
export function IdleGuard() {
  const { t } = useTranslation()
  const [left, setLeft] = useState<number | null>(null)
  useEffect(() => {
    touch()
    const check = () => {
      const idle = idleFor()
      if (idle >= IDLE_MS) return closeIdle()
      setLeft(idle >= WARN_MS ? Math.ceil((IDLE_MS - idle) / 1000) : null)
      if (shouldTell() && navigator.onLine) void send('post', '/auth/active').catch(() => undefined)
    }
    // A phone taken out of a pocket hours later: the first touch must not pass for activity.
    const act = () => (idleFor() >= IDLE_MS ? closeIdle() : touch())
    const timer = setInterval(check, 1000)
    for (const sign of SIGNS) window.addEventListener(sign, act, { passive: true, capture: true })
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      for (const sign of SIGNS) window.removeEventListener(sign, act, { capture: true })
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  if (left === null) return null
  const stay = () => {
    touch()
    setLeft(null)
  }
  return (
    <Sheet title={t('idle.title')} onClose={stay}>
      <div className="py-2 text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-notice-tint text-notice"><Timer className="size-8" aria-hidden /></span>
        <p className="money mt-4 text-4xl font-bold tracking-tight" aria-hidden>{left}</p>
        <p className="mx-auto mt-2 max-w-xs text-[0.9375rem] text-muted">{t('idle.hint')}</p>
      </div>
      <Button className="mt-4 w-full" onClick={stay}>{t('idle.stay')}</Button>
    </Sheet>
  )
}
