import { expect, test } from 'claude-code/testing'

import { adviceOf } from '../../src/features/stats/domain/advice'
import { parseProjects } from '../../src/features/stats/domain/projects'
import type { Projects } from '../../src/features/stats/domain/projects'
import { NO_TOKENS, parseDays } from '../../src/features/stats/domain/tokens'
import type { Days, Tokens } from '../../src/features/stats/domain/tokens'
import { wordsIn } from '../../src/shared/i18n'
import { LANGUAGE_CODES } from '../../src/shared/i18n/languages'

const TODAY = '2026-01-20'
const THIS_WEEK = '2026-01-18'
const WEEK_BEFORE = '2026-01-08'
const OLD = '2026-01-01'
const tokens = (part: Partial<Tokens>): Tokens => ({ ...NO_TOKENS, ...part })
/** A week that cost 100, and an old day so that there is enough data. */
const days = (week: Partial<Tokens>, before: Partial<Tokens> = {}): Days => ({
  [OLD]: tokens({ usd: 1 }),
  [THIS_WEEK]: tokens({ usd: 100, ...week }),
  [WEEK_BEFORE]: tokens({ usd: 100, ...before }),
})
const none: Projects = {}
const projects = (...usds: number[]): Projects =>
  Object.fromEntries(usds.map((usd, n) => [`p${n}`, { name: `P${n}`, days: { [THIS_WEEK]: tokens({ usd }) } }]))

test('a cache rebuilt over a fifth of the week is told, a fifth is not', () => {
  expect(adviceOf(days({ input: 1000, rebuilt: 210 }), none, TODAY, true)).toEqual({ kind: 'rebuilt', tokens: 210 })
  expect(adviceOf(days({ input: 1000, rebuilt: 200 }), none, TODAY, true)).toBeNull()
})

test('agents over 60% of the cost are told, 60% are not', () => {
  expect(adviceOf(days({ agentsUsd: 61 }), none, TODAY, true)).toEqual({ kind: 'agents', percent: 61 })
  expect(adviceOf(days({ agentsUsd: 60 }), none, TODAY, true)).toBeNull()
})

test('one project of several over 70% is told; a lone project is not', () => {
  expect(adviceOf(days({}), projects(71, 29), TODAY, true)).toEqual({ kind: 'project', name: 'P0', percent: 71 })
  expect(adviceOf(days({}), projects(70, 30), TODAY, true)).toBeNull()
  expect(adviceOf(days({}), projects(100), TODAY, true)).toBeNull()
  // A project that cost nothing in the week does not count as another.
  expect(adviceOf(days({}), projects(100, 0), TODAY, true)).toBeNull()
})

test('a week over 150% of the one before is told; a week before of nothing tells nothing', () => {
  expect(adviceOf(days({ usd: 151 }, { usd: 100 }), none, TODAY, true)).toEqual({ kind: 'grew', percent: 51 })
  expect(adviceOf(days({ usd: 150 }, { usd: 100 }), none, TODAY, true)).toBeNull()
  expect(adviceOf(days({ usd: 500 }, { usd: 0 }), none, TODAY, true)).toBeNull()
})

test('the first rule that holds is told', () => {
  const both = days({ input: 1000, rebuilt: 500, agentsUsd: 300, usd: 400 })
  expect(adviceOf(both, projects(100, 0, 1), TODAY, false)?.kind).toBe('rebuilt')
  expect(adviceOf(days({ agentsUsd: 300, usd: 400 }), none, TODAY, false)?.kind).toBe('agents')
  expect(adviceOf(days({ usd: 400 }), projects(95, 5), TODAY, false)?.kind).toBe('project')
  expect(adviceOf(days({ usd: 400 }), none, TODAY, false)?.kind).toBe('grew')
})

test('with trimming off, that is told only when nothing else holds', () => {
  expect(adviceOf(days({}), none, TODAY, false)).toEqual({ kind: 'trimmingOff' })
  expect(adviceOf(days({}), none, TODAY, true)).toBeNull()
})

test('less than 7 days of data, or a week that cost nothing, gives no advice', () => {
  const short: Days = { '2026-01-14': tokens({ usd: 10, agentsUsd: 10 }), [TODAY]: tokens({ usd: 10, agentsUsd: 10 }) }
  expect(adviceOf(short, none, TODAY, false)).toBeNull()
  const sixDays: Days = { '2026-01-14': tokens({ usd: 10, agentsUsd: 10 }) }
  expect(adviceOf(sixDays, none, TODAY, false)).toBeNull()
  const sevenDays: Days = { '2026-01-13': tokens({ usd: 10 }), [TODAY]: tokens({ usd: 10, agentsUsd: 10 }) }
  expect(adviceOf(sevenDays, none, TODAY, false)?.kind).toBe('agents')
  expect(adviceOf({ [OLD]: tokens({ usd: 5 }) }, none, TODAY, false)).toBeNull()
  expect(adviceOf({}, none, TODAY, false)).toBeNull()
})

// Review focus: a store an older version left (days without `rebuilt`, damaged values) reads as nothing, and nothing throws.
test('a store an older version left reads as nothing, and nothing throws', () => {
  const left = parseDays({
    [OLD]: { input: 5, output: 1, cache: 1 },
    [THIS_WEEK]: { input: 1000, output: 1, cache: 1 },
    '2026-01-19': { input: 'x', usd: Number.NaN, rebuilt: -4 },
    '2026-01-19x': null,
  })
  const damaged = parseProjects({ a: null, b: { name: 5, days: {} }, c: { name: 'c', days: 'x' }, d: { name: 'd', days: left } })
  expect(adviceOf(left, damaged, TODAY, true)).toBeNull()
  expect(adviceOf(parseDays(5), parseProjects([]), TODAY, true)).toBeNull()
  // `rebuilt` that is missing is 0, so that a cache does not look rebuilt.
  expect(adviceOf({ ...left, [THIS_WEEK]: { ...left[THIS_WEEK]!, rebuilt: Number.NaN } }, none, TODAY, true)).toBeNull()
})

test('every advice keeps its placeholders in every language', () => {
  for (const language of LANGUAGE_CODES) {
    const words = wordsIn(language)
    expect([language, words.adviceRebuilt.includes('{tokens}')]).toEqual([language, true])
    expect([language, words.adviceAgents.includes('{percent}')]).toEqual([language, true])
    expect([language, words.adviceProject.includes('{name}') && words.adviceProject.includes('{percent}')]).toEqual([language, true])
    expect([language, words.adviceGrew.includes('{percent}')]).toEqual([language, true])
    expect([language, words.adviceTrimming.length > 0 && words.thisWeek.length > 0]).toEqual([language, true])
  }
})
