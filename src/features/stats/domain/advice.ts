import { ADVICE_DAYS, AGENTS_FROM_SHARE, GREW_FROM, PROJECT_FROM_SHARE, REBUILT_FROM_SHARE } from '../constants'
import type { Projects } from './projects'
import { sumBetween } from './tokens'
import type { Days } from './tokens'

export type Advice =
  | { kind: 'rebuilt'; tokens: number }
  | { kind: 'agents'; percent: number }
  | { kind: 'project'; name: string; percent: number }
  | { kind: 'grew'; percent: number }
  | { kind: 'trimmingOff' }

const dayBefore = (day: string, n: number): string => new Date(Date.parse(`${day}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10)

/** The one thing that would save most this week, or null: none is better than a forced one. */
export const adviceOf = (days: Days, projects: Projects, today: string, isTrimming: boolean): Advice | null => {
  // A month kept together is older than any day kept apart.
  if (!Object.keys(days).some(key => key.length <= '2026-01'.length || key <= dayBefore(today, ADVICE_DAYS))) return null
  const week = sumBetween(days, dayBefore(today, ADVICE_DAYS - 1), today)
  if (!(week.usd > 0)) return null
  const before = sumBetween(days, dayBefore(today, 2 * ADVICE_DAYS - 1), dayBefore(today, ADVICE_DAYS))

  if (week.rebuilt > REBUILT_FROM_SHARE * week.input) return { kind: 'rebuilt', tokens: week.rebuilt }
  if (week.agentsUsd > AGENTS_FROM_SHARE * week.usd) return { kind: 'agents', percent: Math.round((week.agentsUsd / week.usd) * 100) }

  const spent = Object.values(projects)
    .map(({ name, days: held }) => ({ name, usd: sumBetween(held, dayBefore(today, ADVICE_DAYS - 1), today).usd }))
    .filter(({ usd }) => usd > 0)
  const total = spent.reduce((sum, one) => sum + one.usd, 0)
  const top = spent.reduce<{ name: string; usd: number } | null>((best, one) => (best === null || one.usd > best.usd ? one : best), null)
  if (spent.length > 1 && top !== null && top.usd > PROJECT_FROM_SHARE * total)
    return { kind: 'project', name: top.name, percent: Math.round((top.usd / total) * 100) }

  if (before.usd > 0 && week.usd > (1 + GREW_FROM) * before.usd) return { kind: 'grew', percent: Math.round((week.usd / before.usd - 1) * 100) }
  return isTrimming ? null : { kind: 'trimmingOff' }
}
