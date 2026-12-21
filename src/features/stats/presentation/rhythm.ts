import { LANGUAGES } from '../../../shared/i18n/languages'
import type { Language } from '../../../shared/i18n/languages'
import { textWidth } from '../../../shared/text-width'
import { FAINT, toneAt } from '../../../shared/theme/colors'
import type { Palette } from '../../../shared/theme/colors'
import { BUSIEST_HOURS } from '../constants'
import { busiest } from '../domain/rhythm'

/** Columns of a chart. In the terminal each is `cells` wide with `gap` after it; a label stands under the start of its column. */
export type Columns = { values: readonly number[]; labels: readonly (string | null)[]; cells: number; gap: number }

const HOURS_OF_DAY = 24
/** The letters of a day's name under its column. */
const NAME_LENGTH = 3
/** A Monday, from which the names of the days are asked for. */
const MONDAY = [2026, 11, 21] as const

const nameOfDay = (language: Language, at: number, form: 'short' | 'long'): string =>
  new Date(MONDAY[0], MONDAY[1], MONDAY[2] + at).toLocaleDateString(LANGUAGES[language].locale, { weekday: form })

/** `Mon` to `Sun` in the language chosen, Monday first, without the dot some end with. */
export const weekdayNames = (language: Language): string[] =>
  Array.from({ length: 7 }, (_, at) => [...nameOfDay(language, at, 'short').replace(/\./g, '')].slice(0, NAME_LENGTH).join(''))

export const weekdayColumns = (values: readonly number[], language: Language): Columns => {
  const labels = weekdayNames(language)
  return { values, labels, cells: Math.max(...labels.map(textWidth)), gap: 1 }
}

/** Every sixth hour is named: a name for each has no room. */
export const hourColumns = (values: readonly number[]): Columns => ({
  values,
  labels: values.map((_, hour) => (hour % 6 === 0 ? String(hour) : null)),
  cells: 1,
  gap: 0,
})

/** The cells a chart takes in the terminal. */
export const widthOf = ({ values, cells, gap }: Columns): number => values.length * (cells + gap) - gap

const BLOCKS = ' ▁▂▃▄▅▆▇█'
const EIGHTHS = 8

/**
 * The chart for the terminal: `rows` strings, top first. The tallest column is full, and
 * the others are to its measure in eighths of a cell; what is more than nothing is never drawn as nothing.
 */
export const columnRows = ({ values, cells, gap }: Columns, rows: number): string[] => {
  const max = Math.max(...values, 0)
  const levels = values.map(value => (value > 0 && max > 0 ? Math.max(1, Math.round((value / max) * rows * EIGHTHS)) : 0))
  return Array.from({ length: rows }, (_, row) => {
    const under = (rows - 1 - row) * EIGHTHS
    return levels
      .map(level => (BLOCKS[Math.min(EIGHTHS, Math.max(0, level - under))] ?? ' ').repeat(cells))
      .join(' '.repeat(gap))
  })
}

/** The row of names under the chart, each at the start of its column, as wide as the chart. */
export const labelRow = (columns: Columns): string => {
  let row = ''
  let width = 0
  columns.labels.forEach((label, at) => {
    const start = at * (columns.cells + columns.gap)
    if (label === null || width > start) return
    row += ' '.repeat(start - width) + label
    width = start + textWidth(label)
  })
  return row + ' '.repeat(Math.max(0, widthOf(columns) - width))
}

/** About the pixels of a column of a day and of an hour, and of the chart, in the apps. */
const HEIGHT = 44
const LABELS = 14
const FONT = 10
const LEAST = 3
/** Both charts are as wide, so that one stands straight under the other. */
const WIDE = { column: 28, gap: 7, corner: 4 }
const NARROW = { column: 8, gap: 2, corner: 2.5 }

export type Picture = { source: string; width: number; height: number }

/**
 * The chart for the apps: one picture. Each column is a track in the ground of what is not used,
 * filled from below in the colour of what is, as the bars are, so that it reads on every theme.
 */
export const columnsPicture = ({ values, labels }: Columns, palette: Palette): Picture => {
  const { used, rest } = toneAt(palette, 0)
  const { column, gap, corner } = values.length > 7 ? NARROW : WIDE
  const width = values.length * (column + gap) - gap
  const height = HEIGHT + LABELS
  const max = Math.max(...values, 0)
  const drawn = values.map((value, at) => {
    const x = at * (column + gap)
    const filled = value > 0 && max > 0 ? Math.max(LEAST, (value / max) * HEIGHT) : 0
    const track = `<rect x="${x}" width="${column}" height="${HEIGHT}" rx="${corner}" fill="${rest.ground}"/>`
    const fill = filled === 0 ? '' :
      `<rect x="${x}" y="${(HEIGHT - filled).toFixed(1)}" width="${column}" height="${filled.toFixed(1)}" rx="${Math.min(corner, filled / 2).toFixed(1)}" fill="${used.ground}"/>`
    const label = labels[at] ?? null
    const name = label === null ? '' :
      `<text x="${x + column / 2}" y="${HEIGHT + LABELS - 3}" text-anchor="middle" font-family="system-ui, 'Segoe UI', sans-serif" font-size="${FONT}" fill="${FAINT}">${label}</text>`
    return track + fill + name
  })
  const source = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${drawn.join('')}</svg>`

  return { source, width, height }
}

export const percentText = (share: number): string => `${Math.round(share)}%`

/** `Wednesday 24%`; null with nothing counted. */
export const busiestDayText = (weekdays: readonly number[], language: Language): string | null => {
  const day = busiest(weekdays, 1)
  return day && `${nameOfDay(language, day.from, 'long')} ${percentText(day.share)}`
}

/** `20-23 31%`, over midnight `23-2`; null with nothing counted. */
export const busiestHoursText = (hours: readonly number[]): string | null => {
  const stretch = busiest(hours, BUSIEST_HOURS)
  return stretch && `${stretch.from}-${(stretch.from + BUSIEST_HOURS) % HOURS_OF_DAY} ${percentText(stretch.share)}`
}

const dateOf = (day: string): Date => {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number)
  return new Date(year, month - 1, date)
}
const dayAndMonth = (language: Language) => new Intl.DateTimeFormat(LANGUAGES[language].locale, { day: 'numeric', month: 'short' })

/** `10 Jan` in the language chosen. */
export const dayText = (day: string, language: Language): string => dayAndMonth(language).format(dateOf(day))

/** `5-11 Jan`, or `29 Dec - 4 Jan`, in the language chosen. */
export const rangeText = (first: string, last: string, language: Language): string =>
  dayAndMonth(language).formatRange(dateOf(first), dateOf(last)).replace(/[\u2009\u202f]/g, ' ').replace(/[\u2010-\u2015\u2212]/g, '-')
