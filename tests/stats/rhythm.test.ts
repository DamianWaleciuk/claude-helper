import { expect, test } from 'claude-code/testing'

import { addToHour, busiest, byHour, byWeekday, daysUntil, firstDay, hasDaysOf, monthGrid, parseHours, weekendShare, weeksUntil } from '../../src/features/stats/domain/rhythm'
import type { Hours } from '../../src/features/stats/domain/rhythm'
import { NO_TOKENS, sumOfAll } from '../../src/features/stats/domain/tokens'
import { calendarOf, calendarPicture } from '../../src/features/stats/presentation/calendar'
import { busiestDayText, busiestHoursText, columnRows, columnsPicture, dayText, hourColumns, labelRow, rangeText, weekdayColumns, weekdayNames, widthOf } from '../../src/features/stats/presentation/rhythm'
import { LANGUAGE_CODES } from '../../src/shared/i18n/languages'
import { textWidth } from '../../src/shared/text-width'
import { PALETTES, shadesOf } from '../../src/shared/theme/colors'
import { hourOf } from '../../src/shared/time'

const day = (n: number) => new Date(Date.UTC(2026, 0, n)).toISOString().slice(0, 10)
const hoursWith = (at: Record<number, number>): number[] => Array.from({ length: 24 }, (_, hour) => at[hour] ?? 0)
const cost = (usd: number) => ({ ...NO_TOKENS, usd })

test('the local hour of a time', () => {
  expect(hourOf(new Date(2026, 11, 21, 9, 59).getTime())).toBe(9)
})

test('a cost adds up in its hour of its day', () => {
  let hours = addToHour({}, '2026-12-21', 9, 2)
  hours = addToHour(hours, '2026-12-21', 9, 3)
  expect(hours['2026-12-21']).toEqual(hoursWith({ 9: 5 }))
})

test('sixty days leave the 56 newest', () => {
  let hours: Hours = {}
  for (let n = 1; n <= 60; n += 1) hours = addToHour(hours, day(n), 0, 1)
  expect(Object.keys(hours).length).toBe(56)
  expect(Object.keys(hours).sort()[0]).toBe(day(5))
})

// Review Focus (2): what an older version or a damaged store left reads as nothing.
test('damaged hours are left out, and nothing throws', () => {
  for (const bad of [null, [], 'x', 5, { a: [] }]) expect(parseHours(bad)).toEqual({})
  const good = hoursWith({ 3: 1.5 })
  expect(parseHours({ '2026-12-21': good.slice(1) })).toEqual({})
  expect(parseHours({ '2026-12-21': hoursWith({ 3: -1 }) })).toEqual({})
  expect(parseHours({ '2026-12-21': hoursWith({ 3: Number.NaN }) })).toEqual({})
  expect(parseHours({ '2026-12-21': [...good.slice(1), 'x'] })).toEqual({})
  expect(parseHours({ '2026-12': good })).toEqual({})
  expect(parseHours({ '2026-12-21': good, '2026-12-22': null })).toEqual({ '2026-12-21': good })
})

// Review Focus (5): by the calendar, so that a change of the clocks loses or doubles no day.
test('the days until one, over a year and over a change of the clocks', () => {
  expect(daysUntil('2027-01-02', 3)).toEqual(['2026-12-31', '2027-01-01', '2027-01-02'])
  for (const last of ['2026-03-30', '2026-11-02']) {
    const keys = daysUntil(last, 56)
    expect(new Set(keys).size).toBe(56)
    expect(keys.at(-1)).toBe(last)
  }
})

test('the cost by day of the week, Monday first', () => {
  const days = { '2026-12-21': cost(2), '2026-12-27': cost(3), '2026-12-28': cost(4), '2026-12': cost(100), '2026-11-02': cost(50) }
  const sums = byWeekday(days, daysUntil('2026-12-28', 8))
  expect(sums).toEqual([6, 0, 0, 0, 0, 0, 3])
})

test('the cost by hour, and the days that have hours', () => {
  const hours = { '2026-12-20': hoursWith({ 9: 1, 23: 2 }), '2026-12-21': hoursWith({ 9: 4 }) }
  expect(byHour(hours, daysUntil('2026-12-21', 5))).toEqual(hoursWith({ 9: 5, 23: 2 }))
  expect(byHour(hours, ['2026-12-21'])).toEqual(hoursWith({ 9: 4 }))
  expect(firstDay(hours)).toBe('2026-12-20')
  expect(firstDay({})).toBe(null)
})

test('the weeks until this one, each from its Monday', () => {
  // A Wednesday: its week goes on to the Sunday to come.
  const weeks = weeksUntil('2026-12-23', 8)
  expect(weeks.length).toBe(8)
  expect(weeks.at(-1)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'])
  expect(weeks[0]?.[0]).toBe('2026-11-02')
  // On a Sunday the oldest day is 55 days back, which the hours kept still hold.
  expect(weeksUntil('2026-12-27', 8)[0]?.[0]).toBe('2026-11-02')
  expect(weeksUntil('2026-12-21', 1)).toEqual([weeks.at(-1) ?? []])
})

test('the share of the weekend', () => {
  expect(weekendShare([1, 1, 1, 1, 1, 2, 3])).toBe(50)
  expect(weekendShare([0, 0, 0, 0, 0, 0, 0])).toBe(null)
})

test('a day and a week are named in the language chosen', () => {
  expect(dayText('2026-01-10', 'en')).toBe('10 Jan')
  // How wide the dash stands is the runtime's own.
  expect(rangeText('2026-01-05', '2026-01-11', 'en')).toMatch(/^5\s?-\s?11 Jan$/)
  expect(rangeText('2025-12-29', '2026-01-04', 'en')).toContain('Dec')
  expect(rangeText('2026-01-05', '2026-01-11', 'pl')).toContain('sty')
})

// Review Focus (3): the busiest hours may go over midnight.
test('the busiest in a row', () => {
  expect(busiest(hoursWith({ 23: 2, 0: 2, 1: 2, 12: 3 }), 3)).toEqual({ from: 23, share: (6 / 9) * 100 })
  expect(busiest([1, 5, 2, 0, 0, 0, 0], 1)).toEqual({ from: 1, share: 62.5 })
  expect(busiest(hoursWith({}), 3)).toBe(null)
  // Of equal stretches, the one that begins with the most, and then the earlier.
  expect(busiest(hoursWith({ 2: 1, 10: 1 }), 3)?.from).toBe(2)
})

test('in the terminal a column is full, half or nothing, in eighths of a cell', () => {
  expect(columnRows({ values: [0, 1, 2], labels: [null, null, null], cells: 1, gap: 0 }, 3)).toEqual(['  █', ' ▄█', ' ██'])
  // What is little beside the most is still seen.
  expect(columnRows({ values: [1, 1000], labels: [null, null], cells: 1, gap: 0 }, 3)[2]).toBe('▁█')
  // Nothing counted draws nothing, and divides nothing.
  expect(columnRows({ values: [0, 0], labels: [null, null], cells: 2, gap: 1 }, 2)).toEqual(['     ', '     '])
})

test('the names stand under their columns, and the row is as wide as the chart', () => {
  const hours = hourColumns(Array.from({ length: 24 }, () => 1))
  const row = labelRow(hours)
  expect(row.length).toBe(24)
  for (const hour of [0, 6, 12, 18]) expect(row.slice(hour).startsWith(String(hour))).toBe(true)
  for (const language of LANGUAGE_CODES) {
    const days = weekdayColumns([1, 2, 3, 4, 5, 6, 7], language)
    expect(weekdayNames(language).length).toBe(7)
    expect(textWidth(labelRow(days))).toBe(widthOf(days))
    for (const one of columnRows(days, 3)) expect(one.length).toBe(widthOf(days))
  }
  expect(weekdayNames('en')).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])
  expect(weekdayNames('pl')[0]).toBe('pon')
})

test('in the apps a chart is one picture: a track for each column, filled where there is a cost', () => {
  const { used, rest } = PALETTES.green.ok
  const { source, width, height } = columnsPicture(weekdayColumns([0, 1, 2, 0, 0, 0, 4], 'en'), PALETTES.green)
  expect(source.split(`fill="${rest.ground}"`).length - 1).toBe(7)
  expect(source.split(`fill="${used.ground}"`).length - 1).toBe(3)
  expect(source).toContain(`width="${width}" height="${height}"`)
  expect(source).toContain('>Mon</text>')
})

test('the busiest day and hours are told with their shares', () => {
  expect(busiestDayText([1, 0, 3, 0, 0, 0, 0], 'en')).toBe('Wednesday 75%')
  expect(busiestDayText([0, 0, 0, 0, 0, 0, 0], 'en')).toBe(null)
  expect(busiestHoursText(hoursWith({ 23: 2, 0: 2, 1: 2, 12: 2 }))).toBe('23-2 75%')
  expect(busiestHoursText(hoursWith({}))).toBe(null)
})

test('all that was ever counted is the days and the months summed up', () => {
  expect(sumOfAll({ '2026-10': cost(100), '2026-12-20': cost(2), '2026-12-21': cost(3) }).usd).toBe(105)
  expect(sumOfAll({})).toEqual(NO_TOKENS)
})

test('a month as weeks from Monday', () => {
  // December 2026 begins on a Tuesday and ends on a Thursday.
  const grid = monthGrid('2026-12')
  expect(grid.length).toBe(5)
  expect(grid[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'])
  expect(grid[4]).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null, null])
  // February 2027 is four whole weeks; a month that begins on a Sunday takes six.
  expect(monthGrid('2027-02').length).toBe(4)
  expect(monthGrid('2026-11').length).toBe(6)
  expect(hasDaysOf({ '2026-12-20': cost(1), '2026-11': cost(5) }, '2026-12')).toBe(true)
  expect(hasDaysOf({ '2026-12-20': cost(1), '2026-11': cost(5) }, '2026-11')).toBe(false)
})

test('a day of the calendar is as deep as its cost beside the most of the month', () => {
  const weeks = calendarOf(monthGrid('2026-12'), { '2026-12-01': cost(8), '2026-12-02': cost(4), '2026-12-03': cost(0.01), '2026-11-30': cost(99) })
  expect(weeks[0]).toEqual([null, { number: 1, level: 4 }, { number: 2, level: 2 }, { number: 3, level: 1 }, { number: 4, level: 0 }, { number: 5, level: 0 }, { number: 6, level: 0 }])
  // Nothing counted in the month: every day is there, in the shade of nothing.
  expect(calendarOf(monthGrid('2026-12'), {}).flat().filter(day => day !== null).every(day => day.level === 0)).toBe(true)
  const { source } = calendarPicture(weeks, PALETTES.green, 'en')
  expect(source.split('<rect').length - 1).toBe(31)
  expect(source).toContain('>Mon</text>')
  expect(source).toContain(`fill="${PALETTES.green.ok.used.ground}"`)
})

const luminance = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map(at => Number.parseInt(hex.slice(at, at + 2), 16) / 255).map(part => (part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05)

test('the number of a day reads on every shade of every palette', () => {
  for (const palette of Object.values(PALETTES)) {
    const shades = shadesOf(palette, 4)
    expect(shades[0]?.ground).toBe(palette.ok.rest.ground)
    expect(shades[4]?.ground).toBe(palette.ok.used.ground)
    for (const { ground, ink } of shades) expect(contrast(ground, ink)).toBeGreaterThan(4)
  }
})
