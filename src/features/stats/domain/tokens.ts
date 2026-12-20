import type { StatsTokens } from '../../../../types'

export type Tokens = StatsTokens
/** Tokens by local day, `2026-01-31`; older ones by month, `2026-01`. */
export type Days = Record<string, Tokens>

/** As many days are kept apart as the last 30 and the 30 before them take. */
export const KEPT_DAYS = 62
export const NO_TOKENS: Tokens = { input: 0, output: 0, cache: 0, saved: 0, usd: 0, mainUsd: 0, agentsUsd: 0, rebuilt: 0 }

const MONTH_LENGTH = '2026-01'.length
export const monthOf = (day: string): string => day.slice(0, MONTH_LENGTH)

export const add = (a: Tokens, b: Partial<Tokens>): Tokens => ({
  input: a.input + (b.input ?? 0),
  output: a.output + (b.output ?? 0),
  cache: a.cache + (b.cache ?? 0),
  saved: a.saved + (b.saved ?? 0),
  usd: a.usd + (b.usd ?? 0),
  mainUsd: a.mainUsd + (b.mainUsd ?? 0),
  agentsUsd: a.agentsUsd + (b.agentsUsd ?? 0),
  rebuilt: a.rebuilt + (b.rebuilt ?? 0),
})

/** Adds to a day. Days past `KEPT_DAYS` go together into their month, so that nothing is forgotten and little is kept. */
export const addToDay = (days: Days, day: string, tokens: Partial<Tokens>): Days => {
  const all = { ...days, [day]: add(days[day] ?? NO_TOKENS, tokens) }
  const apart = new Set(Object.keys(all).filter(key => key.length > MONTH_LENGTH).sort().slice(-KEPT_DAYS))
  const next: Days = {}
  for (const [key, one] of Object.entries(all).sort(([a], [b]) => a.localeCompare(b))) {
    const place = apart.has(key) ? key : monthOf(key)
    next[place] = add(next[place] ?? NO_TOKENS, one)
  }
  return next
}

/** What of the cost of a session is not counted yet. It falls only where it began anew, as after `/clear`. */
export const costSince = (counted: number, usd: number): number => (usd >= counted ? usd - counted : usd)

const sumOf = (days: Days, isIn: (day: string) => boolean): Tokens =>
  Object.entries(days)
    .filter(([day]) => isIn(day))
    .reduce((sum, [, tokens]) => add(sum, tokens), NO_TOKENS)

/** The sum of the days from one to another, both with it. */
export const sumBetween = (days: Days, first: string, last: string): Tokens =>
  sumOf(days, day => day.length > MONTH_LENGTH && day >= first && day <= last)

/** All that was ever counted, the months summed up with it. */
export const sumOfAll = (days: Days): Tokens => sumOf(days, () => true)

export const sumOfMonth = (days: Days, month: string): Tokens => sumOf(days, day => monthOf(day) === month)

/** Every month from the first one counted to this one, also those between with nothing in them. */
export const monthsUntil = (days: Days, current: string): string[] => {
  const first = Object.keys(days).map(monthOf).sort()[0] ?? current
  const months = [current]
  for (let month = current; month > first; months.unshift(month)) {
    const [year = 0, number = 1] = month.split('-').map(Number)
    month = number > 1 ? `${year}-${String(number - 1).padStart(2, '0')}` : `${year - 1}-12`
  }
  return months
}

const isCount = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0
const countOf = (n: unknown): number => (isCount(n) ? n : 0)

/** What was saved, less what is damaged. Days of an older version tell nothing of what was spared, nor of the cost. */
export const parseDays = (saved: unknown): Days => {
  if (typeof saved !== 'object' || saved === null) return {}
  return Object.fromEntries(
    Object.entries(saved as Record<string, Partial<Tokens> | null>).flatMap(([day, t]) =>
      /^\d{4}-\d\d(-\d\d)?$/.test(day) && t && isCount(t.input) && isCount(t.output) && isCount(t.cache)
        ? [[day, {
            input: t.input, output: t.output, cache: t.cache,
            saved: countOf(t.saved), usd: countOf(t.usd), mainUsd: countOf(t.mainUsd), agentsUsd: countOf(t.agentsUsd), rebuilt: countOf(t.rebuilt),
          }]]
        : [],
    ),
  )
}
