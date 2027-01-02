import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import { z } from 'zod'
import { Button, ButtonLink, ErrorNote, Input, PasswordInput } from '../../components/ui'
import { ApiError, openSession, send } from '../../lib/api'
import type { Me } from '../../lib/types'
import { useSession } from '../../stores/session'
import { AuthLayout } from './AuthLayout'

const schema = z.object({ identifier: z.string().trim().min(3), password: z.string().min(1), code: z.string().trim().optional() })
type Fields = z.infer<typeof schema>

export function Login() {
  const { t, i18n } = useTranslation()
  const ready = (useLocation().state as { ready?: boolean } | null)?.ready
  const expired = useSession((s) => s.expired)
  const idle = useSession((s) => s.idle)
  const [needsCode, setNeedsCode] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Fields>({ resolver: zodResolver(schema) })

  const submit = async (values: Fields) => {
    setError(null)
    try {
      const me = await send<Me>('post', '/auth/login', { identifier: values.identifier, password: values.password, ...(needsCode && values.code ? { code: values.code } : {}) })
      openSession(me)
      if (me.user.language !== i18n.language) await i18n.changeLanguage(me.user.language)
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === 'TWO_FACTOR_REQUIRED') setNeedsCode(true)
      else setError(cause)
    }
  }
  const required = (failed: unknown) => (failed ? t('auth.required') : undefined)
  return (
    <AuthLayout>
      <h1 className="text-3xl font-bold tracking-tight">{t('auth.title')}</h1>
      <p className="mt-2 mb-7 text-muted lg:hidden">{t('app.tagline')}</p>
      <form className="space-y-5 lg:mt-7" noValidate onSubmit={(e) => void handleSubmit(submit)(e)}>
        {(expired || idle) && !ready && <p role="status" className="rounded-2xl bg-notice-tint px-4 py-3 text-sm font-medium text-notice">{t(idle ? 'idle.ended' : 'error.UNAUTHENTICATED')}</p>}
        {ready && <p role="status" className="rounded-2xl bg-tint px-4 py-3 text-sm font-medium text-positive">{t('auth.ready')}</p>}
        <Input label={t('auth.identifier')} autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="+243…" error={required(errors.identifier)} {...register('identifier')} />
        <PasswordInput label={t('auth.password')} autoComplete="current-password" error={required(errors.password)} {...register('password')} />
        {needsCode && <Input label={t('auth.code')} hint={t('auth.codeHint')} autoComplete="one-time-code" autoFocus {...register('code')} />}
        {error ? <ErrorNote error={error} /> : null}
        <Button type="submit" className="w-full" busy={isSubmitting}>{t('auth.submit')}</Button>
      </form>
      <div className="mt-7 border-t border-line pt-6">
        <p className="mb-3 text-center text-sm text-muted">{t('auth.noAccount')}</p>
        <ButtonLink to="/register" variant="secondary" className="w-full">{t('auth.register')}</ButtonLink>
      </div>
      <p className="mt-6 text-sm text-muted">{t('auth.forgot')}</p>
    </AuthLayout>
  )
}
