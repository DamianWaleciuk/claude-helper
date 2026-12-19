import { expect, test } from 'claude-code/testing'

import { addToDay, parseDays, sumSince } from '../../src/features/stats/domain/tokens'
import type { Days } from '../../src/features/stats/domain/tokens'

const one = { input: 1, output: 2, cache: 3 }

test('days add up, and the oldest go', () => {
  let days: Days = {}
  for (let d = 1; d <= 31; d += 1) days = addToDay(days, `2026-01-${String(d).padStart(2, '0')}`, one)
  days = addToDay(addToDay(days, '2026-02-01', one), '2026-02-01', one)
  expect(Object.keys(days).length).toBe(31)
  expect(days['2026-01-01']).toBeUndefined()
  expect(sumSince(days, '2026-01-31')).toEqual({ input: 3, output: 6, cache: 9 })
})

test('damaged days are left out', () => {
  expect(parseDays({ '2026-01-01': one, '2026-01-02': { input: 'x' }, '2026-01-03': null })).toEqual({ '2026-01-01': one })
  expect(parseDays(5)).toEqual({})
})
