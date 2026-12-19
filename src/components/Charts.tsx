import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useTranslation } from 'react-i18next'
import { formatMoney, formatMonth, formatShortDay } from '../lib/format'
import type { Currency } from '../lib/types'

type Row = { at: string } & Record<string, string | number>

/** Bars are positioned with numbers; every label shows the exact text sent by the server. */
export default function MonthChart({ data, series, currency, label, unit = 'month' }: { data: Row[]; series: { key: string; label: string; color: string }[]; currency?: Currency; label: string; unit?: 'day' | 'week' | 'month' }) {
  const { i18n } = useTranslation()
  const rows = data.map((d) => ({ name: unit === 'month' ? formatMonth(d.at) : formatShortDay(d.at), source: d, ...Object.fromEntries(series.map((s) => [s.key, Number(d[s.key])])) }))
  const compact = new Intl.NumberFormat(i18n.language, { notation: 'compact' })
  return (
    <figure aria-label={label}>
      {series.length > 1 && (
        <figcaption className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[0.8125rem] text-muted">
          {series.map((s) => <span key={s.key} className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: s.color }} />{s.label}</span>)}
        </figcaption>
      )}
      <div className="h-52">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 208 }}>
          <BarChart data={rows} barGap={2} barCategoryGap="28%" margin={{ top: 4, right: 0, bottom: 0, left: 0 }} accessibilityLayer>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="name" minTickGap={12} axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} dy={6} />
            <YAxis axisLine={false} tickLine={false} width={42} tick={{ fill: 'var(--muted)', fontSize: 12 }} tickFormatter={(v: number) => compact.format(v)} tickCount={4} allowDecimals={Boolean(currency)} />
            <Tooltip
              cursor={{ fill: 'var(--sunken)' }}
              content={({ active, payload }) => {
                const row = payload?.[0]?.payload as (typeof rows)[number] | undefined
                if (!active || !row) return null
                return (
                  <div className="rounded-xl border border-line bg-surface px-3 py-2 text-[0.8125rem] shadow-card">
                    <p className="mb-1 font-semibold">{row.name}</p>
                    {series.map((s) => <p key={s.key} className="flex justify-between gap-4"><span className="text-muted">{s.label}</span><span className="money font-medium">{currency ? formatMoney(String(row.source[s.key]), currency) : row.source[s.key]}</span></p>)}
                  </div>
                )
              }}
            />
            {series.map((s) => <Bar key={s.key} dataKey={s.key} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={26} isAnimationActive={false} />)}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  )
}
