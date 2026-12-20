import { expect, test } from 'claude-code/testing'

import { expiredTokens, isSameReset, resetsOf, runsOutSoon } from '../../src/features/alerts/domain/alerts'
import { wordsIn } from '../../src/shared/i18n'
import { LANGUAGE_CODES } from '../../src/shared/i18n/languages'
import { HOUR, MINUTE } from '../../src/shared/time'

const NOW = 100 * HOUR
const limit = { id: 'five_hour', label: 'Session', length: 5 * HOUR, percent: 90, resetsAt: NOW, pace: null }

test('a reset is news for a limit nearly used up, and not long after', () => {
  expect(resetsOf([limit], NOW)).toEqual([limit])
  expect(resetsOf([limit], NOW - 1)).toEqual([])
  expect(resetsOf([{ ...limit, percent: 79 }], NOW)).toEqual([])
  // The computer slept.
  expect(resetsOf([limit], NOW + HOUR)).toEqual([])
})

test('a limit is told to run out once that is near', () => {
  const runsOut = (inMs: number, percent = 60) => runsOutSoon({ ...limit, percent, resetsAt: NOW + 4 * HOUR, pace: { kind: 'runsOut', at: NOW + inMs } }, NOW)
  expect(runsOut(HOUR)).toBe(NOW + HOUR)
  expect(runsOut(HOUR + MINUTE)).toBeNull()
  expect(runsOut(HOUR, 49)).toBeNull()
  expect(runsOut(0, 100)).toBeNull()
  expect(runsOutSoon({ ...limit, pace: { kind: 'lasts' } }, NOW)).toBeNull()
})

test('one reset is the same though told a little apart, and the next one is another', () => {
  expect(isSameReset(NOW, NOW + MINUTE, 5 * HOUR)).toBe(true)
  expect(isSameReset(NOW, NOW + 5 * HOUR, 5 * HOUR)).toBe(false)
  expect(isSameReset(undefined, NOW, 5 * HOUR)).toBe(false)
})

test('only a cache that is cold and large is worth a word', () => {
  expect(expiredTokens({ isWarm: false, recacheTokens: 170_000 })).toBe(170_000)
  expect(expiredTokens({ isWarm: true, recacheTokens: 170_000 })).toBeNull()
  expect(expiredTokens({ isWarm: false, recacheTokens: 49_999 })).toBeNull()
  expect(expiredTokens({ isWarm: false })).toBeNull()
  expect(expiredTokens(undefined)).toBeNull()
  for (const language of LANGUAGE_CODES) expect(wordsIn(language).cacheExpired).toContain('{tokens}')
})
