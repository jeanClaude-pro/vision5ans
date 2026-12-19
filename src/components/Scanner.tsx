import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { ApiError, send } from '../lib/api'
import { Button, ErrorNote, Input, Sheet } from './ui'

/** Reads a membership card with the camera, or takes the reference by hand. The server identifies the partner. */
export function Scanner({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const video = useRef<HTMLVideoElement>(null)
  const [camera, setCamera] = useState<'on' | 'denied' | 'missing'>('on')
  const [manual, setManual] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const last = useRef('')

  const lookup = async (code: string) => {
    if (last.current === code) return
    last.current = code
    setBusy(true)
    setError(null)
    try {
      const { id } = await send<{ id: string }>('post', '/collect/lookup', { code })
      onClose()
      void navigate(`/collect/${id}`)
    } catch (cause) {
      setError(cause)
      setTimeout(() => (last.current = ''), 2500)
    } finally {
      setBusy(false)
    }
  }
  const latest = useRef(lookup)
  useEffect(() => {
    latest.current = lookup
  })

  useEffect(() => {
    let stopped = false
    let stop = () => {}
    void (async () => {
      try {
        if (!navigator.mediaDevices) throw new DOMException('', 'NotFoundError')
        const { BrowserQRCodeReader } = await import('@zxing/browser')
        if (stopped || !video.current) return
        const controls = await new BrowserQRCodeReader().decodeFromConstraints({ video: { facingMode: 'environment' } }, video.current, (result) => {
          if (result) void latest.current(result.getText())
        })
        stop = () => controls.stop()
        if (stopped) stop()
      } catch (cause) {
        if (!stopped) setCamera((cause as Error).name === 'NotAllowedError' ? 'denied' : 'missing')
      }
    })()
    return () => {
      stopped = true
      stop()
    }
  }, [])

  const unknown = error instanceof ApiError && ['NOT_FOUND', 'VALIDATION_ERROR'].includes(error.code)
  return (
    <Sheet title={t('scan.title')} onClose={onClose}>
      {camera === 'on' ? (
        <>
          <div className="relative aspect-square overflow-hidden rounded-3xl bg-black">
            <video ref={video} className="size-full object-cover" muted playsInline />
            <div className="pointer-events-none absolute inset-[16%] rounded-3xl ring-3 ring-white/90" />
          </div>
          <p className="mt-3 text-center text-sm text-muted">{t('scan.hint')}</p>
        </>
      ) : <p className="rounded-2xl bg-notice-tint px-4 py-3 text-sm text-notice">{t(camera === 'denied' ? 'scan.denied' : 'scan.missing')}</p>}
      <form className="mt-5 space-y-3" onSubmit={(e) => { e.preventDefault(); last.current = ''; void lookup(manual.trim()) }}>
        <Input label={t('scan.manual')} placeholder="VP-0001" autoCapitalize="characters" autoComplete="off" value={manual} onChange={(e) => setManual(e.target.value)} error={unknown ? t('scan.unknown') : undefined} />
        {error && !unknown ? <ErrorNote error={error} /> : null}
        <Button type="submit" variant="secondary" className="w-full" busy={busy} disabled={manual.trim().length < 3}>{t('scan.open')}</Button>
      </form>
    </Sheet>
  )
}
