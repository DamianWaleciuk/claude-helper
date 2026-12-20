import type { Words } from '../../../shared/i18n'
import { LANGUAGES } from '../../../shared/i18n/languages'
import type { Language } from '../../../shared/i18n/languages'
import { shortTokens } from '../../../shared/i18n/tokens'
import { textWidth } from '../../../shared/text-width'
import { DAY, dayOf } from '../../../shared/time'
import type { ProjectRow } from '../domain/projects'
import { sumBetween, sumOfAll } from '../domain/tokens'
import type { Days, Tokens } from '../domain/tokens'

export type Table = { heads: readonly string[]; rows: readonly { label: string; cells: readonly string[] }[] }

/** What is told of a period with nothing to compare it to. */
const NONE = '–'
export const sumOfLast = (days: Days, now: number, length: number, before = 0): Tokens =>
  sumBetween(days, dayOf(now - (before + length - 1) * DAY), dayOf(now - before * DAY))

export const usedTable = (session: Tokens, days: Days, now: number, words: Words): Table => ({
  heads: [words.input, words.output, words.cache],
  rows: [
    { label: words.thisSession, tokens: session },
    { label: words.today, tokens: sumOfLast(days, now, 1) },
    { label: words.lastDays, tokens: sumOfLast(days, now, 7) },
    { label: words.daysBefore, tokens: sumOfLast(days, now, 7, 7) },
    { label: words.lastMonth, tokens: sumOfLast(days, now, 30) },
    { label: words.monthBefore, tokens: sumOfLast(days, now, 30, 30) },
    { label: words.allTime, tokens: sumOfAll(days) },
  ].map(({ label, tokens: { input, output, cache } }) => ({ label, cells: [input, output, cache].map(shortTokens) })),
})

/** Every period beside the one as long right before it. */
const besideBefore = (days: Days, now: number, words: Words, tell: (tokens: Tokens) => string) =>
  ([[words.today, 1], [words.lastDays, 7], [words.lastMonth, 30]] as const).map(([label, length]) => ({
    label,
    cells: [sumOfLast(days, now, length), sumOfLast(days, now, length, length)].map(tell),
  }))

export const savedTable = (session: Tokens, days: Days, now: number, words: Words): Table => ({
  heads: [words.now, words.before],
  rows: [
    { label: words.thisSession, cells: [shortTokens(session.saved), NONE] },
    ...besideBefore(days, now, words, ({ saved }) => shortTokens(saved)),
    { label: words.allTime, cells: [shortTokens(sumOfAll(days).saved), NONE] },
  ],
})

/** `$1.87`, and from a hundred on without the cents. */
export const usdText = (usd: number): string => `$${usd.toFixed(usd < 100 ? 2 : 0)}`

export const costTable = (session: number | null, days: Days, now: number, words: Words): Table => ({
  heads: [words.now, words.before],
  rows: [
    ...(session === null ? [] : [{ label: words.thisSession, cells: [usdText(session), NONE] }]),
    ...besideBefore(days, now, words, ({ usd }) => usdText(usd)),
    { label: words.allTime, cells: [usdText(sumOfAll(days).usd), NONE] },
  ],
})

export const monthTable = (month: Tokens, earlier: Tokens | null, words: Words): Table => ({
  heads: [words.wholeMonth, words.monthEarlier],
  rows: ([
    [words.input, ({ input }) => shortTokens(input)],
    [words.output, ({ output }) => shortTokens(output)],
    [words.cache, ({ cache }) => shortTokens(cache)],
    [words.saved, ({ saved }) => shortTokens(saved)],
    [words.cost, ({ usd }) => usdText(usd)],
  ] satisfies [string, (tokens: Tokens) => string][]).map(([label, tell]) => ({ label, cells: [tell(month), earlier === null ? NONE : tell(earlier)] })),
})

/** `December 2026` in the language chosen. */
export const monthName = (month: string, language: Language): string => {
  const [year = 0, number = 1] = month.split('-').map(Number)
  const name = new Date(year, number - 1, 1).toLocaleDateString(LANGUAGES[language].locale, { month: 'long', year: 'numeric' })
  return `${name.charAt(0).toUpperCase()}${name.slice(1)}`
}

const GAP = 2
const USUAL = 12

/** The widths of the table in so many columns; null where it has no room and each line tells the names itself. */
export const widthsOf = (labels: readonly string[], heads: readonly string[], columns: number): { name: number; count: number } | null => {
  const name = Math.max(...labels.map(textWidth)) + GAP
  const narrowest = Math.max(...heads.map(textWidth)) + 1
  const count = Math.min(Math.max(USUAL, narrowest), Math.floor((columns - name) / heads.length))
  return count >= narrowest ? { name, count } : null
}

export const isFitting = ({ heads, rows }: Table, columns: number): boolean => widthsOf(rows.map(({ label }) => label), heads, columns) !== null

const percentText = (share: number): string => `${Math.round(share)}%`

/** The projects of the last 30 days, with the sum of the others in a row of their own. */
export const projectsTable = ({ rows, rest }: { rows: readonly ProjectRow[]; rest: ProjectRow | null }, words: Words): Table => ({
  heads: [words.today, words.lastDays, words.lastMonth, words.share],
  rows: [...rows, ...(rest ? [{ ...rest, name: words.others }] : [])].map(({ name, today, week, month, share }) => ({
    label: name,
    cells: [usdText(today), usdText(week), usdText(month), percentText(share)],
  })),
})

/** The projects of a month by their cost. */
export const monthProjectsTable = (
  { rows, rest }: { rows: readonly { name: string; usd: number; share: number }[]; rest: { usd: number; share: number } | null },
  words: Words,
): Table => ({
  heads: [words.cost, words.share],
  rows: [...rows, ...(rest ? [{ ...rest, name: words.others }] : [])].map(({ name, usd, share }) => ({
    label: name,
    cells: [usdText(usd), percentText(share)],
  })),
})
