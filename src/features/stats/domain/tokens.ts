import type { StatsTokens } from '../../../../types'

export type Tokens = StatsTokens
/** Tokens by local day, `2026-01-31`. */
export type Days = Record<string, Tokens>

export const KEPT_DAYS = 31
export const NO_TOKENS: Tokens = { input: 0, output: 0, cache: 0 }

export const add = (a: Tokens, b: Tokens): Tokens => ({
  input: a.input + b.input,
  output: a.output + b.output,
  cache: a.cache + b.cache,
})

/** Adds to a day and forgets the oldest past `KEPT_DAYS`. */
export const addToDay = (days: Days, day: string, tokens: Tokens): Days => {
  const all = { ...days, [day]: add(days[day] ?? NO_TOKENS, tokens) }
  return Object.fromEntries(Object.entries(all).sort(([a], [b]) => a.localeCompare(b)).slice(-KEPT_DAYS))
}

/** The sum from a day on. */
export const sumSince = (days: Days, first: string): Tokens =>
  Object.entries(days)
    .filter(([day]) => day >= first)
    .reduce((sum, [, tokens]) => add(sum, tokens), NO_TOKENS)

const isCount = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0

/** What was saved, less what is damaged. */
export const parseDays = (saved: unknown): Days => {
  if (typeof saved !== 'object' || saved === null) return {}
  return Object.fromEntries(
    Object.entries(saved as Record<string, Partial<Tokens> | null>).flatMap(([day, t]) =>
      t && isCount(t.input) && isCount(t.output) && isCount(t.cache)
        ? [[day, { input: t.input, output: t.output, cache: t.cache }]]
        : [],
    ),
  )
}
