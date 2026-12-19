import { expect, test } from 'claude-code/testing'

import { wordsIn } from '../../src/shared/i18n'
import { DEFAULT_SETTINGS } from '../../src/shared/settings/settings'
import { HOUR } from '../../src/shared/time'
import { SESSION_LIMIT } from '../../src/features/usage/constants'
import { parsePlan, parseReset, parseUsageReport } from '../../src/features/usage/infrastructure/usage-report'
import { isAccountDue } from '../../src/features/usage/domain/account'
import { paceOf } from '../../src/features/usage/domain/pace'
import { contextLevel } from '../../src/features/usage/domain/usage'
import { barRuns } from '../../src/features/usage/presentation/bar'
import { lookOf } from '../../src/features/usage/presentation/look'
import { layoutOf } from '../../src/features/usage/presentation/layout'
import { meters } from '../../src/features/usage/presentation/meters'
import { terminalLine } from '../../src/features/usage/presentation/terminal-line'

const LOOK = lookOf(DEFAULT_SETTINGS)
const NOW = Date.parse('2026-01-10T12:00:00Z')
const CONTEXT = { tokens: 45_000, window: 200_000, percent: 23, compactAt: 167_000 }
const limit = (percent: number, resetsAt: number) => ({ kind: 'five_hour', percent, resetsAt })
const INPUT = {
  limits: { takenAt: 1, windows: [limit(80, NOW + HOUR)] },
  context: CONTEXT, agents: [], models: [], now: NOW, settings: DEFAULT_SETTINGS, words: wordsIn('en'),
}
const agent = (id: string, percent: number, isActive = true) => ({
  id, name: id, isActive, context: { tokens: percent * 2000, window: 200_000, percent, compactAt: null },
})

const bar = (percent: number, marker: number | null, cells: number, isWhole: boolean) =>
  barRuns({ percent, level: 'ok', marker, cells, ...LOOK }, isWhole)
const sum = (widths: number[]) => widths.reduce((a, b) => a + b, 0)

test('the percentage is in the very middle, at every width', () => {
  for (const isWhole of [true, false]) {
    for (let cells = 6; cells <= 24; cells += 1) {
      for (const percent of [0, 5, 37, 50, 99, 100]) {
        for (const marker of [null, 0, 37, 50, 100]) {
          const runs = bar(percent, marker, cells, isWhole)
          const parts = runs.flatMap(run => run.parts)
          const first = parts.findIndex(part => part.kind === 'label')
          const last = parts.findLastIndex(part => part.kind === 'label')
          const before = sum(parts.slice(0, first).map(part => part.width))
          const after = sum(parts.slice(last + 1).map(part => part.width))
          expect(Math.abs(before - after)).toBeLessThan(0.001)
          expect(parts.filter(part => part.kind === 'label').map(part => part.text).join('')).toBe(`${percent}%`)
          // One bar: what is used and the rest, the line breaks neither.
          expect(runs.length <= 2).toBe(true)
          expect(parts.filter(part => part.kind === 'line').length).toBe(marker === null ? 0 : 1)
          if (isWhole) expect(parts.every(part => Number.isInteger(part.width))).toBe(true)
        }
      }
    }
  }
})

test('the digits change ink where the fill ends', () => {
  const runs = bar(50, null, 15, true)
  expect(runs.map(run => run.paint)).toEqual([LOOK.palette.ok, LOOK.palette.track])
  expect(runs.map(run => run.parts.map(part => part.text).join(''))).toEqual(['50', '%'])
})

test('everything stays on one line: bars, then labels, then details give way', () => {
  const list = meters(INPUT)
  const at = (columns: number) => layoutOf(list, columns, false, LOOK)
  expect(at(200)).toMatchObject({ cells: 24, isShort: false, hasDetails: true })
  expect(at(50).cells).toBeLessThan(24)
  expect(at(32)).toMatchObject({ isShort: false, hasDetails: true })
  expect(at(28)).toMatchObject({ isShort: true, hasDetails: true })
  expect(at(22)).toMatchObject({ isShort: true, hasDetails: false })
  for (let columns = 1; columns <= 200; columns += 1) expect(at(columns).isStacked).toBe(false)
  // A narrow column beside the chat has the height for a row each.
  expect(layoutOf(list, 20, true, LOOK)).toMatchObject({ isStacked: true, labelWidth: 7 })
})

test('the context warns by what is left to auto-compact', () => {
  const thresholds = { warning: 70, error: 90 }
  expect(contextLevel(CONTEXT, thresholds)).toBe('ok')
  expect(contextLevel({ ...CONTEXT, tokens: 150_000 }, thresholds)).toBe('warning')
  expect(contextLevel({ ...CONTEXT, tokens: 163_000 }, thresholds)).toBe('error')
  expect(contextLevel({ ...CONTEXT, percent: 95, compactAt: null }, thresholds)).toBe('error')
})

test('the context is first, and a passed reset drops the percentage', () => {
  expect(meters(INPUT).map(m => m.label)).toEqual(['Context', 'Session'])
  const over = meters({ ...INPUT, limits: { takenAt: 1, windows: [limit(80, NOW - 1)] } })[1]
  expect([over?.percent, over?.detail]).toEqual([null, 'reset'])
  expect(meters({ ...INPUT, settings: { ...DEFAULT_SETTINGS, hidden: ['context'] } }).length).toBe(1)
})

test('agents: the fullest beside the session, the viewed one in its place', () => {
  const agents = [agent('a', 20), agent('b', 60), agent('done', 90, false)]
  const beside = meters({ ...INPUT, agents })[1]
  expect([beside?.label, beside?.percent, beside?.detail]).toEqual(['Agents', 60, '×2'])
  const viewed = meters({ ...INPUT, agents, agentId: 'done' })
  expect([viewed[0]?.label, viewed[0]?.percent]).toEqual(['Agent', 90])
  expect(viewed.length).toBe(2)
})

test('the terminal row shortens to what fits', () => {
  const plain = (columns: number) => terminalLine(meters(INPUT), columns, LOOK).replace(/\x1b\[[\d;]+m/g, '')
  for (const columns of [120, 80, 60, 40]) expect(plain(columns).length <= columns).toBe(true)
  expect(plain(120).length).toBeGreaterThan(plain(60).length)
  expect(plain(60)).toContain('Context')
  expect(plain(20)).toBe('ctx 23% 45k/200k │ 5h 80% 1h 0m')
})

test('the pace of a limit', () => {
  const pace = (percent: number, elapsed: number) =>
    paceOf(limit(percent, NOW + SESSION_LIMIT.length - elapsed), SESSION_LIMIT.length, NOW)
  expect(pace(50, HOUR)).toEqual({ kind: 'runsOut', at: NOW + HOUR })
  expect(pace(10, HOUR)).toEqual({ kind: 'lasts' })
  expect(pace(5, 60_000)).toEqual({ kind: 'early' })
  expect(paceOf(limit(50, NOW - 1), SESSION_LIMIT.length, NOW)).toBe(null)
})

test('the settings change what the bars tell and how', () => {
  const settings = { ...DEFAULT_SETTINGS, hasDetails: false, hasCompactLine: false, hidden: ['agents' as const] }
  const list = meters({ ...INPUT, settings, agents: [agent('a', 20)] })
  expect(list.map(m => [m.label, m.detail, m.marker])).toEqual([['Context', '', null], ['Session', '', null]])

  const look = lookOf({ ...settings, percentage: 'remaining', labels: 'short', barWidth: 'wide', colors: 'blue' })
  expect(layoutOf(list, 200, false, look)).toMatchObject({ cells: 40, isShort: true })
  const plain = terminalLine(list, 200, look).replace(/\x1b\[[\d;]+m/g, '')
  expect(plain).toMatch(/^ctx +77% +│ 5h +20% +$/)
  const left = barRuns({ percent: 80, level: 'warning', marker: 90, cells: 20, ...look }, false)
  expect(Math.abs((left[0]?.width ?? 0) - 4)).toBeLessThan(0.001)
  expect(left[0]?.parts.some(part => part.kind === 'line')).toBe(true)
})

const REPORT = `You are currently using your subscription to power your Claude Code usage

Current session: 6% used · 40m of 5h · resets Jan 10, 2:50pm (Europe/Berlin)
Current week (all models): 58% used · day 3 of 7 · resets Jan 14, 7am (Europe/Berlin)
`
const local = (...parts: [number, number, number, number, number]) => new Date(...parts).getTime()

test('the report of Claude Code: the limits the account has, and no other', () => {
  const now = local(2026, 0, 10, 12, 0)
  const windows = [
    { kind: 'five_hour', percent: 6, resetsAt: local(2026, 0, 10, 14, 50) },
    { kind: 'seven_day', percent: 58, resetsAt: local(2026, 0, 14, 7, 0) },
  ]
  const fable = { label: 'Fable', percent: 12, resetsAt: local(2026, 0, 14, 7, 0) }
  expect(parseUsageReport(REPORT, now)).toEqual({ windows, models: [] })
  expect(parseUsageReport(`${REPORT}Current week (Fable): 12% used · resets Jan 14, 7am (Europe/Berlin)\r\n`, now)).toEqual({ windows, models: [fable] })
  expect(parseUsageReport('Current session: 0% used', now)).toEqual({ windows: [{ kind: 'five_hour', percent: 0, resetsAt: null }], models: [] })
  expect(parseUsageReport('Total cost: $0.00', now)).toBe(null)

  const list = meters({ ...INPUT, models: [{ ...fable, resetsAt: NOW + 50 * HOUR }] })
  expect([list.at(-1)?.label, list.at(-1)?.percent, list.at(-1)?.detail]).toEqual(['Fable', 12, '2d 2h'])
})

test('the time of a reset, in every form, over the end of a day and of a year', () => {
  const now = local(2026, 11, 31, 23, 0)
  expect(parseReset('2:50am', now)).toBe(local(2027, 0, 1, 2, 50))
  expect(parseReset('23:30', now)).toBe(local(2026, 11, 31, 23, 30))
  expect(parseReset('Jan 3, 12am', now)).toBe(local(2027, 0, 3, 0, 0))
  expect(parseReset('Dec 31, 12:05pm', now)).toBe(local(2026, 11, 31, 12, 5))
  expect(parseReset('soon', now)).toBe(null)
})

test('of the answer about the login only the plan is taken', () => {
  expect(parsePlan(JSON.stringify({ email: 'a@b.c', subscriptionType: 'pro' }))).toBe('pro')
  expect(parsePlan(JSON.stringify({ subscriptionType: null }))).toBe(null)
  expect(parsePlan('Not logged in')).toBe(null)
})

test('Claude Code is asked every 5 minutes, and sooner after a reset', () => {
  const MINUTE = 60_000
  const held = { takenAt: NOW, plan: 'max', windows: [limit(80, NOW + 2 * MINUTE)], models: [] }
  expect(isAccountDue(null, 0, NOW)).toBe(true)
  expect(isAccountDue(held, NOW, NOW + MINUTE)).toBe(false)
  expect(isAccountDue(held, NOW, NOW + 2 * MINUTE)).toBe(true)
  expect(isAccountDue(held, NOW + 2 * MINUTE, NOW + 2.5 * MINUTE)).toBe(false)
  expect(isAccountDue({ ...held, windows: [] }, NOW, NOW + 5 * MINUTE)).toBe(true)
})
