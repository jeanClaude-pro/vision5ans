import { AlertCircle, ArrowLeft, ChevronDown, Eye, EyeOff, Loader2, X, type LucideIcon } from 'lucide-react'
import {
  useEffect, useId, useRef, useState,
  type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes,
} from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { cx } from '../lib/cx'
import { errorText } from '../lib/errors'

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger'
const button = (variant: Variant, className?: string) =>
  cx(
    'inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 text-[0.9375rem] font-semibold transition duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50',
    variant === 'primary' && 'bg-brand text-on-brand shadow-[0_10px_24px_-12px_var(--brand)] hover:-translate-y-0.5 hover:brightness-110',
    variant === 'secondary' && 'border border-line bg-surface text-ink hover:bg-sunken',
    variant === 'quiet' && 'text-brand hover:bg-tint',
    variant === 'danger' && 'bg-danger-tint text-danger hover:opacity-85',
    className,
  )

export function Button({ variant = 'primary', busy, icon: Icon, className, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; busy?: boolean; icon?: LucideIcon }) {
  return (
    <button type="button" {...props} disabled={props.disabled || busy} className={button(variant, className)}>
      {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : Icon && <Icon className="size-5 shrink-0" aria-hidden />}
      {children}
    </button>
  )
}
export function ButtonLink({ to, variant = 'primary', icon: Icon, className, children }: { to: string; variant?: Variant; icon?: LucideIcon; className?: string; children: ReactNode }) {
  return (
    <Link to={to} className={button(variant, className)}>
      {Icon && <Icon className="size-5 shrink-0" aria-hidden />}
      {children}
    </Link>
  )
}
export function IconButton({ label, icon: Icon, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; icon: LucideIcon }) {
  return (
    <button type="button" aria-label={label} title={label} {...props} className={cx('grid size-11 shrink-0 place-items-center rounded-full transition hover:bg-sunken active:scale-95', className)}>
      <Icon className="size-5" aria-hidden />
    </button>
  )
}

export const Card = ({ className, children }: { className?: string; children: ReactNode }) => (
  <div className={cx('card-surface rounded-3xl border border-line/90 bg-surface p-4 shadow-card sm:p-5', className)}>{children}</div>
)

export function Section({ title, hint, action, children, className }: { title: string; hint?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('min-w-0', className)}>
      <div className="mb-3 flex min-h-8 items-center justify-between gap-3">
        <h2 className="text-[1.0625rem] font-semibold tracking-tight">{title}</h2>
        {action}
      </div>
      {hint && <p className="-mt-2 mb-3 max-w-prose text-sm text-muted">{hint}</p>}
      {children}
    </section>
  )
}
export const SectionLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to} className="-my-2 rounded-lg px-1 py-3 text-sm font-semibold text-brand hover:underline">{children}</Link>
)

export function PageTitle({ title, back, action }: { title: string; back?: string; action?: ReactNode }) {
  const { t } = useTranslation()
  return (
    <header className="mb-6 flex min-h-11 items-center gap-2 sm:mb-7">
      {back && (
        <Link to={back} aria-label={t('common.back')} className="-ml-2 grid size-11 shrink-0 place-items-center rounded-full hover:bg-sunken">
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
      )}
      <h1 className="min-w-0 flex-1 text-2xl font-extrabold tracking-[-0.025em] sm:text-3xl">{title}</h1>
      {action}
    </header>
  )
}

// ───────────── Forms

const control = 'h-12 w-full min-w-0 rounded-2xl border border-line bg-surface px-4 text-base outline-none transition placeholder:text-muted/70 focus:border-brand focus:ring-3 focus:ring-brand/15 aria-invalid:border-danger'

interface FieldProps { label: string; hint?: string | undefined; error?: string | undefined }
export function Field({ label, hint, error, children }: FieldProps & { children: (a11y: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => ReactNode }) {
  const id = useId()
  const note = error ?? hint
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
      {children({ id, ...(note ? { 'aria-describedby': `${id}-note` } : {}), ...(error ? { 'aria-invalid': true } : {}) })}
      {note && <p id={`${id}-note`} className={cx('mt-1.5 text-[0.8125rem]', error ? 'font-medium text-danger' : 'text-muted')}>{note}</p>}
    </div>
  )
}
export const Input = ({ label, hint, error, className, ...props }: InputHTMLAttributes<HTMLInputElement> & FieldProps) => (
  <Field label={label} hint={hint} error={error}>{(a11y) => <input {...a11y} {...props} className={cx(control, className)} />}</Field>
)
export const Select = ({ label, hint, error, className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & FieldProps) => (
  <Field label={label} hint={hint} error={error}>{(a11y) => <select {...a11y} {...props} className={cx(control, 'pr-9', className)}>{children}</select>}</Field>
)
export function PasswordInput(props: InputHTMLAttributes<HTMLInputElement> & FieldProps) {
  const { t } = useTranslation()
  const { label, hint, error, ...rest } = props
  const [visible, setVisible] = useState(false)
  return (
    <Field label={label} hint={hint} error={error}>
      {(a11y) => (
        <div className="relative">
          <input {...a11y} {...rest} type={visible ? 'text' : 'password'} className={cx(control, 'pr-14')} />
          <IconButton className="absolute top-0.5 right-1 text-muted" label={visible ? t('auth.hide') : t('auth.show')} icon={visible ? EyeOff : Eye} onClick={() => setVisible(!visible)} />
        </div>
      )}
    </Field>
  )
}

export function Segmented<T extends string>({ label, value, options, onChange, showLabel = true }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void; showLabel?: boolean }) {
  const name = useId()
  return (
    <fieldset className="min-w-0">
      <legend className={showLabel ? 'mb-1.5 text-sm font-medium' : 'sr-only'}>{label}</legend>
      <div className="flex gap-1 rounded-2xl bg-sunken p-1">
        {options.map((o) => (
          <label key={o.value} className="relative min-w-0 flex-1 cursor-pointer">
            <input type="radio" name={name} className="peer absolute inset-0 opacity-0" checked={value === o.value} onChange={() => onChange(o.value)} />
            <span className="flex min-h-11 items-center justify-center rounded-xl px-2 text-center text-sm leading-tight font-medium text-muted transition peer-checked:bg-surface peer-checked:text-ink peer-checked:shadow-card peer-focus-visible:outline-2 peer-focus-visible:outline-brand">
              {o.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

// ───────────── States

export type Tone = 'positive' | 'notice' | 'danger' | 'neutral'
export const Badge = ({ tone, icon: Icon, children }: { tone: Tone; icon?: LucideIcon; children: ReactNode }) => (
  <span className={cx(
    'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap',
    tone === 'positive' && 'bg-tint text-positive', tone === 'notice' && 'bg-notice-tint text-notice',
    tone === 'danger' && 'bg-danger-tint text-danger', tone === 'neutral' && 'bg-sunken text-muted',
  )}>
    {Icon && <Icon className="size-3.5" aria-hidden />}
    {children}
  </span>
)

export const Empty = ({ icon: Icon, title, hint, action }: { icon: LucideIcon; title: string; hint?: string; action?: ReactNode }) => (
  <div className="flex flex-col items-center rounded-3xl border border-dashed border-line px-6 py-10 text-center">
    <Icon className="mb-3 size-7 text-muted" strokeWidth={1.6} aria-hidden />
    <p className="font-semibold">{title}</p>
    {hint && <p className="mt-1 max-w-xs text-sm text-muted">{hint}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
)
export const Skeleton = ({ className }: { className?: string }) => <div className={cx('animate-pulse rounded-3xl bg-sunken', className)} />

export function ErrorNote({ error }: { error: unknown }) {
  return (
    <p role="alert" className="flex items-start gap-2 rounded-2xl bg-danger-tint px-4 py-3 text-sm font-medium text-danger">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{errorText(error)}</span>
    </p>
  )
}

/** Loading, failure and content of one server answer. Old data stays visible during a refresh. */
export function Loaded<T>({ query, skeleton, children }: { query: { data: T | undefined; error: unknown; isFetching: boolean; refetch: () => unknown }; skeleton?: ReactNode; children: (data: T) => ReactNode }) {
  const { t } = useTranslation()
  if (query.data !== undefined) return children(query.data)
  if (query.error) {
    return (
      <div className="flex flex-col items-center rounded-3xl border border-line bg-surface px-6 py-10 text-center" role="alert">
        <AlertCircle className="mb-3 size-7 text-danger" aria-hidden />
        <p className="font-semibold">{t('error.title')}</p>
        <p className="mt-1 mb-5 text-sm text-muted">{errorText(query.error)}</p>
        <Button variant="secondary" busy={query.isFetching} onClick={() => void query.refetch()}>{t('common.retry')}</Button>
      </div>
    )
  }
  return <div aria-busy="true" aria-label={t('common.loading')}>{skeleton ?? <div className="space-y-4"><Skeleton className="h-40" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>}</div>
}

/** A native modal dialog: bottom sheet on a phone, centred window on a larger screen. */
export function Sheet({ title, onClose, locked, children }: { title: string; onClose: () => void; locked?: boolean; children: ReactNode }) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
      dialog.close()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={id}
      onCancel={(e) => {
        if (e.target !== ref.current) return
        e.preventDefault()
        if (!locked) onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current && !locked) onClose()
      }}
    >
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
        <div className="mb-4 flex items-center gap-2">
          <h2 id={id} className="min-w-0 flex-1 text-xl font-bold tracking-tight">{title}</h2>
          {!locked && <IconButton className="-mr-2" label={t('common.close')} icon={X} onClick={onClose} />}
        </div>
        {children}
      </div>
    </dialog>
  )
}

export const Rows = ({ rows, className }: { rows: ([string, ReactNode] | null | false)[]; className?: string }) => (
  <dl className={cx('divide-y divide-line', className)}>
    {rows.filter((r) => Boolean(r)).map((r) => {
      const [label, value] = r as [string, ReactNode]
      return (
        <div key={label} className="flex items-baseline justify-between gap-5 py-3 text-[0.9375rem]">
          <dt className="min-w-[30%] flex-1 text-muted">{label}</dt>
          <dd className="max-w-[68%] text-right font-medium break-words">{value}</dd>
        </div>
      )
    })}
  </dl>
)

const TOPICS = ['savings', 'where', 'pending', 'limit', 'interest', 'monthly', 'early', 'late', 'failed'] as const
/** Plain answers to the questions people ask about their money. Closed until touched. */
export function Explain({ topics = TOPICS }: { topics?: readonly (typeof TOPICS)[number][] }) {
  const { t } = useTranslation()
  return (
    <div className="divide-y divide-line rounded-3xl border border-line bg-surface px-4">
      {topics.map((k) => (
        <details key={k} className="group">
          <summary className="flex min-h-14 list-none items-center gap-3 py-3 font-medium [&::-webkit-details-marker]:hidden">
            <span className="flex-1">{t(`help.${k}.q`)}</span><ChevronDown className="size-5 shrink-0 text-muted transition group-open:rotate-180" aria-hidden />
          </summary>
          <p className="max-w-prose pb-4 text-[0.9375rem] text-muted">{t(`help.${k}.a`)}</p>
        </details>
      ))}
    </div>
  )
}

/** The end of a history: loads what comes before when asked. */
export function More({ query }: { query: { hasNextPage: boolean; isFetchingNextPage: boolean; fetchNextPage: () => unknown } }) {
  const { t } = useTranslation()
  if (!query.hasNextPage) return null
  return <Button variant="secondary" className="mt-4 w-full" busy={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>{t('common.older')}</Button>
}

export function Pager({ page, total, limit, onChange }: { page: number; total: number; limit: number; onChange: (page: number) => void }) {
  const { t } = useTranslation()
  const pages = Math.max(1, Math.ceil(total / limit))
  if (pages === 1) return null
  return (
    <nav className="mt-4 flex items-center justify-between gap-3">
      <Button variant="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>{t('common.previous')}</Button>
      <span className="text-sm text-muted">{t('common.page', { page, pages })}</span>
      <Button variant="secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>{t('common.next')}</Button>
    </nav>
  )
}
