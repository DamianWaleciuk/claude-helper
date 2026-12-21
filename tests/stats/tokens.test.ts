import { expect, test } from 'claude-code/testing'

import { addToDay, costSince, dayBefore, monthsUntil, NO_TOKENS, parseDays, sumBetween, sumOfLast, sumOfMonth } from '../../src/features/stats/domain/tokens'
import type { Days } from '../../src/features/stats/domain/tokens'
import { costTable, monthName, monthTable, savedTable, usedTable, widthsOf } from '../../src/features/stats/presentation/table'
import { wordsIn } from '../../src/shared/i18n'
import { LANGUAGE_CODES } from '../../src/shared/i18n/languages'

const one = { input: 1, output: 2, cache: 3, saved: 4, usd: 0.5, mainUsd: 0.25, agentsUsd: 0.25, rebuilt: 0.5 }
const times = (n: number) => ({ input: n, output: 2 * n, cache: 3 * n, saved: 4 * n, usd: 0.5 * n, mainUsd: 0.25 * n, agentsUsd: 0.25 * n, rebuilt: 0.5 * n })
const day = (n: number) => new Date(Date.UTC(2026, 0, n)).toISOString().slice(0, 10)

test('days add up, and old ones go into their month with nothing lost', () => {
  let days: Days = {}
  for (let n = 1; n <= 100; n += 1) days = addToDay(days, day(n), one)
  days = addToDay(days, day(100), { saved: 4 })
  expect(Object.keys(days).filter(key => key.length > 7).length).toBe(62)
  expect(days['2026-01']).toEqual(times(31))
  expect(days[day(100)]).toEqual({ ...one, saved: 8 })
  // A month partly in days, partly together.
  expect(sumOfMonth(days, '2026-02')).toEqual(times(28))
  expect(sumBetween(days, day(71), day(99))).toEqual(times(29))
  expect(sumBetween(days, day(41), day(70))).toEqual(times(30))
})

test('every month from the first, over the end of a year', () => {
  expect(monthsUntil({ '2025-11': one, '2026-01-10': one }, '2026-02')).toEqual(['2025-11', '2025-12', '2026-01', '2026-02'])
  expect(monthsUntil({}, '2026-02')).toEqual(['2026-02'])
})

test('damaged days are left out, and those of an older version spared nothing', () => {
  expect(parseDays({ '2026-01-01': { input: 1, output: 2, cache: 3 }, '2026-01-02': { input: 'x' }, '2026-01-03': null, x: one })).toEqual({ '2026-01-01': { ...one, saved: 0, usd: 0, mainUsd: 0, agentsUsd: 0, rebuilt: 0 } })
  expect(parseDays({ '2026-01-01': { input: 1, output: 2, cache: 3, rebuilt: 7 } })['2026-01-01']?.rebuilt).toBe(7)
  expect(parseDays(5)).toEqual({})
  expect(sumOfMonth({}, '2026-01')).toEqual(NO_TOKENS)
})

test('in every language the table stands in a usual window, and gives way in a narrow one', () => {
  for (const language of LANGUAGE_CODES) {
    const words = wordsIn(language)
    for (const { heads, rows } of [usedTable(NO_TOKENS, {}, 0, words), savedTable(NO_TOKENS, {}, 0, words), monthTable(NO_TOKENS, null, words), costTable(1, {}, 0, words)]) {
      const widths = widthsOf(rows.map(({ label }) => label), heads, 76)
      expect([language, widths !== null && widths.name + heads.length * widths.count <= 76]).toEqual([language, true])
      expect(widthsOf(rows.map(({ label }) => label), heads, 20)).toBeNull()
    }
    expect(monthName('2026-12', language)).toContain('2026')
  }
  expect(monthName('2026-12', 'pl')).toBe('Grudzień 2026')
})

test('what was saved stands beside the same time before', () => {
  const now = new Date(2026, 1, 28, 12).getTime()
  const days = { '2026-01-20': one, '2026-02-20': one, '2026-02-27': one, '2026-02-28': { ...one, saved: 6 } }
  expect(savedTable({ ...one, saved: 5 }, days, now, wordsIn('en')).rows).toEqual([
    { label: 'This session', cells: ['5', '-'] },
    { label: 'Today', cells: ['6', '4'] },
    { label: '7 days', cells: ['10', '4'] },
    { label: '30 days', cells: ['14', '4'] },
    { label: 'All time', cells: ['18', '-'] },
  ])
})

test('the cost of days and weeks, and no part of a session twice', () => {
  const now = new Date(2026, 1, 28, 12).getTime()
  const days = { '2026-02-10': { ...one, usd: 120 }, '2026-02-20': one, '2026-02-28': { ...one, usd: 2.25 } }
  expect(costTable(1.234, days, now, wordsIn('en')).rows.map(({ cells }) => cells)).toEqual([['$1.23', '-'], ['$2.25', '$0.00'], ['$2.25', '$0.50'], ['$123', '$0.00'], ['$123', '-']])
  expect([costSince(0, 1), costSince(1, 1.5), costSince(1.5, 1.5), costSince(9, 0.25)]).toEqual([1, 0.5, 0, 0.25])
})

test('days are stepped by the calendar, over a change of the clocks and the end of a year', () => {
  // 29 March 2026 has 23 hours in Europe, 25 October has 25: each is one day.
  expect([dayBefore('2026-03-30', 1), dayBefore('2026-03-30', 2), dayBefore('2026-10-26', 1), dayBefore('2026-01-01', 1), dayBefore('2026-03-01', 0)])
    .toEqual(['2026-03-29', '2026-03-28', '2026-10-25', '2025-12-31', '2026-03-01'])
  const days = { '2026-03-23': one, '2026-03-24': one, '2026-03-29': one, '2026-03-30': one }
  expect(sumOfLast(days, '2026-03-30', 1)).toEqual(times(1))
  expect(sumOfLast(days, '2026-03-30', 7)).toEqual(times(3))
  expect(sumOfLast(days, '2026-03-30', 7, 7)).toEqual(times(1))
})
