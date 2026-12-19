import { Loader2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { refreshMoney } from '../lib/api'

const TRIGGER = 72

/** An installed app has no reload button: pulling down from the top reads everything on screen again. */
export function PullToRefresh() {
  const [pull, setPull] = useState(0)
  const [busy, setBusy] = useState(false)
  const distance = useRef(0)
  useEffect(() => {
    let start: number | null = null
    const down = (e: TouchEvent) => {
      const inside = (e.target as Element).closest('dialog, input[type=range]')
      start = window.scrollY <= 0 && !inside && e.touches.length === 1 ? e.touches[0]!.clientY : null
    }
    const move = (e: TouchEvent) => {
      if (start === null) return
      distance.current = window.scrollY > 0 ? 0 : Math.max(0, Math.min(100, (e.touches[0]!.clientY - start) / 2))
      setPull(distance.current)
    }
    const up = () => {
      if (start !== null && distance.current >= TRIGGER) {
        setBusy(true)
        void refreshMoney().finally(() => setBusy(false))
      }
      start = null
      distance.current = 0
      setPull(0)
    }
    const options = { passive: true }
    window.addEventListener('touchstart', down, options)
    window.addEventListener('touchmove', move, options)
    window.addEventListener('touchend', up, options)
    window.addEventListener('touchcancel', up, options)
    return () => {
      window.removeEventListener('touchstart', down)
      window.removeEventListener('touchmove', move)
      window.removeEventListener('touchend', up)
      window.removeEventListener('touchcancel', up)
    }
  }, [])
  if (!busy && pull < 8) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+3.5rem)] z-10 flex justify-center" style={{ transform: `translateY(${busy ? 24 : pull / 2}px)`, opacity: busy ? 1 : pull / TRIGGER }}>
      <span className="grid size-10 place-items-center rounded-full border border-line bg-surface text-brand shadow-card"><Loader2 className={busy ? 'size-5 animate-spin' : 'size-5'} style={busy ? undefined : { transform: `rotate(${pull * 3}deg)` }} aria-hidden /></span>
    </div>
  )
}
