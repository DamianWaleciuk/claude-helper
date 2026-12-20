import type { Language } from '../../../shared/i18n/languages'
import { FAINT, shadesOf } from '../../../shared/theme/colors'
import type { Paint, Palette } from '../../../shared/theme/colors'
import type { Days } from '../domain/tokens'
import { weekdayNames } from './rhythm'
import type { Picture } from './rhythm'

/** The shades a day can have over the one of a day with nothing. */
const STEPS = 4

/** A day of the calendar: its number and how much it cost beside the month's most, 0 to `STEPS`; null for a place with no day. */
export type CalendarDay = { number: number; level: number } | null

/** The weeks of a month with the cost of each day told as a shade. What is more than nothing is never the shade of nothing. */
export const calendarOf = (grid: readonly (readonly (string | null)[])[], days: Days): CalendarDay[][] => {
  const costOf = (day: string) => days[day]?.usd ?? 0
  const max = Math.max(0, ...grid.flat().map(day => (day === null ? 0 : costOf(day))))
  return grid.map(week => week.map(day => {
    if (day === null) return null
    const cost = costOf(day)
    return { number: Number(day.slice(-2)), level: cost > 0 && max > 0 ? Math.max(1, Math.ceil((cost / max) * STEPS)) : 0 }
  }))
}

export const calendarShades = (palette: Palette): Paint[] => shadesOf(palette, STEPS)

/** About the pixels of a day in the apps: as wide as a column of the days of the week, so that the calendar stands under such a chart. */
const CELL = { width: 28, height: 20, gap: 7, row: 5, corner: 4 }
const NAMES = 16
const FONT = 10
/** A number stands on a shade, some of them between light and dark: heavier, it still reads there. */
const NUMBER_WEIGHT = 700
const FACE = "system-ui, 'Segoe UI', sans-serif"

/** The calendar for the apps: one picture, the names of the days over the weeks, each day in the shade of its cost. */
export const calendarPicture = (weeks: readonly (readonly CalendarDay[])[], palette: Palette, language: Language): Picture => {
  const shades = calendarShades(palette)
  const width = 7 * (CELL.width + CELL.gap) - CELL.gap
  const height = NAMES + weeks.length * (CELL.height + CELL.row) - CELL.row
  const middle = (at: number) => at * (CELL.width + CELL.gap) + CELL.width / 2
  const text = (x: number, y: number, ink: string, told: string | number, weight = 400) =>
    `<text x="${x}" y="${y}" text-anchor="middle" font-family="${FACE}" font-size="${FONT}" font-weight="${weight}" fill="${ink}">${told}</text>`
  const names = weekdayNames(language).map((name, at) => text(middle(at), NAMES - 6, FAINT, name))
  const drawn = weeks.flatMap((week, row) => week.map((day, at) => {
    if (day === null) return ''
    const { ground, ink } = shades[day.level] ?? { ground: FAINT, ink: FAINT }
    const y = NAMES + row * (CELL.height + CELL.row)
    return `<rect x="${at * (CELL.width + CELL.gap)}" y="${y}" width="${CELL.width}" height="${CELL.height}" rx="${CELL.corner}" fill="${ground}"/>` +
      text(middle(at), y + CELL.height - 6, ink, day.number, NUMBER_WEIGHT)
  }))
  const source = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${names.join('')}${drawn.join('')}</svg>`

  return { source, width, height }
}
