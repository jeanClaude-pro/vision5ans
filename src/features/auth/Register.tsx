import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { Clock, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { z } from 'zod'
import { Button, ButtonLink, Empty, ErrorNote, Input, PasswordInput } from '../../components/ui'
import { get, openSession, send } from '../../lib/api'
import type { Me } from '../../lib/types'
import { AuthLayout } from './AuthLayout'

const schema = z.object({
  fullName: z.string().trim().min(2),
  phone: z.string().trim().min(6),
  email: z.union([z.literal(''), z.email()]),
  password: z.string().min(10),
})
type Fields = z.infer<typeof schema>

export function Register() {
  const { t, i18n } = useTranslation()
  const registration = useQuery({ queryKey: ['registration'], queryFn: () => get<{ firstAccount: boolean }>('/auth/registration') })
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Fields>({
    resolver: zodResolver(schema), defaultValues: { fullName: '', phone: '', email: '', password: '' },
  })

  const submit = async ({ email, ...values }: Fields) => {
    setError(null)
    try {
      const answer = await send<Me | { pending: true }>('post', '/auth/register', { ...values, ...(email ? { email } : {}), language: i18n.language === 'en' ? 'en' : 'fr' })
      if ('pending' in answer) setPending(true)
      else openSession(answer)
    } catch (cause) {
      setError(cause)
    }
  }
  if (pending) {
    return (
      <AuthLayout>
        <Empty icon={Clock} title={t('auth.pendingTitle')} hint={t('auth.pendingHint')} action={<ButtonLink to="/login" variant="secondary">{t('auth.toLogin')}</ButtonLink>} />
      </AuthLayout>
    )
  }
  return (
    <AuthLayout>
      <h1 className="mb-6 text-3xl font-bold tracking-tight">{t('auth.register')}</h1>
      <form className="space-y-5" noValidate onSubmit={(e) => void handleSubmit(submit)(e)}>
        {registration.data?.firstAccount && (
          <p className="flex gap-3 rounded-2xl bg-tint px-4 py-3 text-sm font-medium text-positive"><ShieldCheck className="size-5 shrink-0" aria-hidden />{t('auth.firstAccount')}</p>
        )}
        <Input label={t('people.name')} autoComplete="name" error={errors.fullName && t('auth.required')} {...register('fullName')} />
        <Input label={t('people.phone')} type="tel" autoComplete="tel" placeholder="+243…" hint={t('people.phoneHint')} error={errors.phone && t('auth.required')} {...register('phone')} />
        <Input label={`${t('people.email')} (${t('common.optional')})`} type="email" autoComplete="email" error={errors.email && t('error.VALIDATION_ERROR')} {...register('email')} />
        <PasswordInput label={t('auth.password')} hint={t('profile.passwordHint')} autoComplete="new-password" error={errors.password && t('auth.passwordShort')} {...register('password')} />
        {error ? <ErrorNote error={error} /> : null}
        <Button type="submit" className="w-full" busy={isSubmitting}>{t('auth.register')}</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">{t('auth.haveAccount')} <Link to="/login" className="inline-block py-2 font-semibold text-brand hover:underline">{t('auth.submit')}</Link></p>
    </AuthLayout>
  )
}
