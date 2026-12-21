import { expect, test } from 'claude-code/testing'

import { wordsIn } from '../../src/shared/i18n'
import { LANGUAGE_CODES } from '../../src/shared/i18n/languages'
import type { Language } from '../../src/shared/i18n/languages'
import { DEFAULT_SETTINGS, THRESHOLDS } from '../../src/shared/settings/settings'
import { toneAt } from '../../src/shared/theme/colors'
import { HOUR } from '../../src/shared/time'
import { SESSION_LIMIT, WEEKLY_LIMIT } from '../../src/features/usage/constants'
import { parsePlan, parseReset, parseUsageReport } from '../../src/features/usage/infrastructure/usage-report'
import { isAccountDue } from '../../src/features/usage/domain/account'
import { paceOf } from '../../src/features/usage/domain/pace'
import { contextHeat, heatOf } from '../../src/features/usage/domain/usage'
import { barPicture, barRuns } from '../../src/features/usage/presentation/bar'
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
  context: CONTEXT, agents: [], models: [], now: NOW, elapsed: null, settings: DEFAULT_SETTINGS, words: wordsIn('en'),
}
const agent = (id: string, percent: number, isActive = true) => ({
  id, name: id, isActive, context: { tokens: percent * 2000, window: 200_000, percent, compactAt: null },
})

const bar = (percent: number, marker: number | null, cells: number) => ({ percent, heat: 0, marker, cells, ...LOOK })
const sum = (widths: number[]) => widths.reduce((a, b) => a + b, 0)

test('in the terminal the percentage is in the very middle, at every width', () => {
  for (let cells = 6; cells <= 24; cells += 1) {
    for (const percent of [0, 5, 37, 50, 99, 100]) {
      for (const marker of [null, 0, 37, 50, 100]) {
        const runs = barRuns(bar(percent, marker, cells))
        const parts = runs.flatMap(run => run.parts)
        const first = parts.findIndex(part => part.kind === 'label')
        const last = parts.findLastIndex(part => part.kind === 'label')
        expect(sum(parts.slice(0, first).map(part => part.width))).toBe(sum(parts.slice(last + 1).map(part => part.width)))
        expect(parts.filter(part => part.kind === 'label').map(part => part.text).join('')).toBe(`${percent}%`)
        expect(runs.length <= 2).toBe(true)
        expect(parts.filter(part => part.kind === 'line').length).toBe(marker === null ? 0 : 1)
      }
    }
  }
})

test('the digits change ink where the fill ends', () => {
  const runs = barRuns(bar(50, null, 15))
  expect(runs.map(run => run.paint)).toEqual([LOOK.palette.ok.used, LOOK.palette.ok.rest])
  expect(runs.map(run => run.parts.map(part => part.text).join('').trim())).toEqual(['50', '%'])
})

test('in the apps a bar is one picture, cut where the fill ends', () => {
  const half = barPicture(bar(50, 92, 20))
  expect([half.width, half.height]).toEqual([140, 18])
  expect(half.source).toContain('<svg width="70.0"')
  expect(half.source.match(/>50%</g)?.length).toBe(2)
  // Nothing used, so nothing of its colour.
  expect(barPicture(bar(0, null, 20)).source).not.toContain(LOOK.palette.ok.used.ground)
  // The line stands where auto-compact starts, for every window to choose; on the digits only over and under them.
  const lines = (marker: number) => [...barPicture(bar(10, marker, 11)).source.matchAll(/<rect x="([\d.]+)" y="\d+" width="5" height="(\d+)"/g)].map(([, x, height]) => [Number(x), Number(height)])
  for (const marker of [7, 17, 27, 37, 47, 57, 67, 77, 87]) expect(Math.abs((lines(marker)[0]?.[0] ?? 0) + 2.5 - marker * 0.77)).toBeLessThan(0.1)
  expect(lines(47).map(([, height]) => height)).toEqual([4, 4])
  expect(lines(77).map(([, height]) => height)).toEqual([18])
})

test('as the window narrows: shorter bars, then the names over them, then more rows', () => {
  const list = meters(INPUT)
  const at = (columns: number) => layoutOf(list, columns, false, LOOK)
  expect(at(200)).toMatchObject({ names: 'beside', cells: 24 })
  expect(at(50).cells).toBeLessThan(24)
  expect(at(32).names).toBe('beside')
  expect(at(28)).toMatchObject({ names: 'above', cells: 13 })
  // With two rows of two, the names stay over the bars; with one in a row they go back beside.
  const four = [...list, ...list]
  for (let columns = 18; columns <= 33; columns += 1) {
    const { names, cells } = layoutOf(four, columns, false, LOOK)
    expect(names).toBe('grid')
    expect(2 * cells + 2).toBeLessThanOrEqual(columns)
  }
  expect(layoutOf(four, 17, false, LOOK).names).toBe('stacked')
  // A narrow column beside the chat has the height for a row each.
  expect(layoutOf(list, 15, true, LOOK)).toMatchObject({ names: 'stacked', labelWidth: 7 })
})

test('the context warns by what is left to auto-compact', () => {
  const thresholds = { warning: 70, error: 90 }
  expect(contextHeat(CONTEXT, thresholds)).toBe(0)
  expect(contextHeat({ ...CONTEXT, tokens: 150_000 }, thresholds)).toBeGreaterThan(0.25)
  expect(contextHeat({ ...CONTEXT, tokens: 163_000 }, thresholds)).toBe(1)
  expect(contextHeat({ ...CONTEXT, percent: 95, compactAt: null }, thresholds)).toBe(1)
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
  expect([beside?.label, beside?.short, beside?.percent, beside?.detail]).toEqual(['Agents', 'Ag', 60, '×2'])
  const viewed = meters({ ...INPUT, agents, agentId: 'done' })
  expect([viewed[0]?.label, viewed[0]?.short, viewed[0]?.percent]).toEqual(['Agent', 'Ag', 90])
  expect(viewed.length).toBe(2)
})

test('the time of the session is last, without a bar, and stays where details go', () => {
  const list = meters({ ...INPUT, elapsed: 65 * 60_000 })
  expect(list.at(-1)).toMatchObject({ label: 'Time', percent: null, detail: '1h 5m' })
  expect(terminalLine(list, 200, LOOK)).toMatch(/ │ Time 1h 5m$/)
  expect(meters({ ...INPUT, elapsed: 0, settings: { ...DEFAULT_SETTINGS, hasDetails: false } }).at(-1)?.detail).toBe('0m')
  expect(meters({ ...INPUT, elapsed: 0, settings: { ...DEFAULT_SETTINGS, hidden: ['duration'] } }).length).toBe(2)
})

test('the terminal row shortens to what fits', () => {
  const plain = (columns: number) => terminalLine(meters(INPUT), columns, LOOK).replace(/\x1b\[[\d;]+m/g, '')
  for (const columns of [120, 80, 60, 40]) expect(plain(columns).length <= columns).toBe(true)
  expect(plain(120).length).toBeGreaterThan(plain(60).length)
  expect(plain(60)).toContain('Context')
  expect(plain(20)).toBe('CTX 23% 45k/200k │ Se 80% 1h 0m')
})

test('the limits are shortened to their first letters, never to the same ones', () => {
  const windows = [limit(80, NOW + HOUR), { ...limit(40, NOW + HOUR), kind: WEEKLY_LIMIT.kind }]
  const shorts = (language: Language) =>
    meters({ ...INPUT, context: null, limits: { takenAt: 1, windows }, words: wordsIn(language) }).map(m => m.short)
  expect(shorts('en')).toEqual(['Se', 'We'])
  expect(shorts('pl')).toEqual(['Se', 'Ty'])
  expect(shorts('es')).toEqual(['Ses', 'Sem'])
  for (const language of LANGUAGE_CODES) expect(new Set(shorts(language)).size).toBe(2)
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
  expect(layoutOf(list, 200, false, look)).toMatchObject({ names: 'beside', cells: 40 })
  const plain = terminalLine(list, 200, look).replace(/\x1b\[[\d;]+m/g, '')
  expect(plain).toMatch(/^CTX +77% +│ Se +20% +$/)
  const left = barPicture({ percent: 80, heat: 0.5, marker: 90, cells: 20, ...look })
  expect(left.source).toContain('<svg width="28.0"')
  expect(left.source).toContain('>20%<')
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

test('from 80% a limit turns red little by little, and from 90% it is red', () => {
  const heats = [79, 80, 83, 86, 89, 90, 100].map(percent => heatOf(percent, THRESHOLDS.normal))
  expect([heats[0], heats[5], heats[6]]).toEqual([0, 1, 1])
  for (let i = 1; i < 6; i += 1) expect(heats[i] ?? 0).toBeGreaterThan(heats[i - 1] ?? 0)
  const grounds = heats.map(heat => toneAt(LOOK.palette, heat).used.ground)
  expect(grounds[0]).toBe(LOOK.palette.ok.used.ground)
  expect(grounds[5]).toBe(LOOK.palette.error.used.ground)
  expect(new Set(grounds).size).toBe(6)
})

test('the context is a share of the whole window of the model, with the line where auto-compact comes', () => {
  // A compaction window of 600k in a model of 1M: 280k are 28% of the million, and the line stands at 58%.
  const context = { tokens: 280_000, window: 1_000_000, percent: 28, compactAt: 580_000 }
  const [meter] = meters({ ...INPUT, context })
  expect([meter?.percent, meter?.detail, meter?.marker]).toEqual([28, '280k/1M', 58])
})
