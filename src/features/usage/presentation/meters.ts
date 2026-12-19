import { isExpired } from '../domain/usage'
import type { Context, Limits } from '../domain/usage'

/** One figure as every surface shows it. */
export type Meter = {
  label: string
  short: string
  /** null: no current reading */
  percent: number | null
  detail: string
}

const MINUTE = 60_000
const WINDOWS = [
  { kind: 'five_hour', label: 'Sesja', short: '5h' },
  { kind: 'seven_day', label: 'Tydzień', short: '7d' },
]
export const RESET_PREFIX = 'reset za '

export const duration = (ms: number): string => {
  // Rounded up, so it never says 0m before the reset.
  const total = Math.max(1, Math.ceil(ms / MINUTE))
  const days = Math.floor(total / 1440)
  const hours = Math.floor((total % 1440) / 60)
  const minutes = total % 60
  if (days > 0) return `${days}d ${hours}h`
  if (hours > 0) return `${hours}h ${minutes}m`
  return `${minutes}m`
}

export const tokens = (n: number): string => {
  if (n >= 1_000_000) return `${Number((n / 1_000_000).toFixed(1))}M`
  return n >= 1000 ? `${Math.round(n / 1000)}k` : String(n)
}

export const meters = (limits: Limits | null, context: Context | null, now: number): Meter[] => {
  const out: Meter[] = []
  for (const { kind, label, short } of WINDOWS) {
    const w = limits?.windows.find(one => one.kind === kind)
    if (!w) continue
    if (isExpired(w, now)) {
      out.push({ label, short, percent: null, detail: 'zresetowany' })
      continue
    }
    const detail = w.resetsAt === null ? '' : `${RESET_PREFIX}${duration(w.resetsAt - now)}`
    out.push({ label, short, percent: Math.round(w.percent), detail })
  }
  if (context) {
    const used = context.tokens === null ? '–' : tokens(context.tokens)
    out.push({
      label: 'Kontekst',
      short: 'ctx',
      percent: context.percent,
      detail: `${used}/${tokens(context.window)}`,
    })
  }
  return out
}
