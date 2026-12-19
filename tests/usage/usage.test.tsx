import { expect, mock, test } from 'claude-code/testing'

import { duration, meters, tokens } from '../../src/features/usage/presentation/meters'
import { terminalLine } from '../../src/features/usage/presentation/terminal-line'

const NOW = Date.parse('2026-01-10T12:00:00Z')
const HOUR = 3_600_000
const iso = (ms: number) => new Date(ms).toISOString()
const USAGE = {
  startedAt: NOW,
  context: { tokens: 45_000, window: 200_000, percent: 23 },
  rateLimits: [
    { kind: 'five_hour', percentUsed: 23.5, resetsAt: iso(NOW + 2 * HOUR + 13 * 60_000) },
    { kind: 'seven_day', percentUsed: 91, resetsAt: iso(NOW + 76 * HOUR) },
  ],
}
const BAND = {
  plugin: 'session-helper',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 100,
    scroll: { offset: 0, bodyRows: 10 }, view: {},
  },
} as const
const status = (text: string | null, maxRows = 5) => ({
  plugin: 'session-helper', surface: 'terminal', component: 'StatusLine',
  props: { text, isManaged: false, isWorking: false, maxRows, columns: 140 },
} as const)

test('formats durations and tokens', () => {
  expect(duration(30_000)).toBe('1m')
  expect(duration(HOUR)).toBe('1h 0m')
  expect(duration(76 * HOUR)).toBe('3d 4h')
  expect(tokens(999)).toBe('999')
  expect(tokens(1_000_000)).toBe('1M')
})

test('a passed reset drops the old percentage; narrow rows shorten', () => {
  const held = { takenAt: 1, windows: [{ kind: 'five_hour', percent: 80, resetsAt: NOW - 1 }] }
  const [m] = meters(held, null, NOW)
  expect(m?.percent).toBe(null)
  expect(m?.detail).toBe('zresetowany')
  const live = meters({ takenAt: 1, windows: [{ kind: 'five_hour', percent: 80, resetsAt: NOW + HOUR }] }, null, NOW)
  expect(terminalLine(live, 80)).toContain('█')
  expect(terminalLine(live, 10)).toContain('5h')
})

test('draws on every surface, keeps the own status line, counts down', async ($, on) => {
  const clock = mock.clock(on, { now: NOW })
  mock.store(on)
  on('session.usage', () => ({ value: USAGE }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>{e.component === 'StatusLine' ? (e.props.text ?? 'none').replace(/\x1b\[\d+m/g, '') : 'engine'}</Text>
  })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const term = await $.ui.mount(status('mine'))
  const text = (await term.find({ type: 'Text' }))?.text ?? ''
  expect(text.startsWith('mine\n')).toBe(true)
  expect(text).toContain('reset za 2h 13m')
  expect(text).toContain('reset za 3d 4h')
  expect(text).toContain('45k/200k')
  await term.unmount()

  const full = await $.ui.mount(status('mine', 1))
  expect((await full.find({ type: 'Text' }))?.text).toBe('mine')
  await full.unmount()

  for (const surface of ['desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect(await ui.find({ type: 'Text', text: /reset za 2h 13m/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /Kontekst/ })).toBeDefined()
    await ui.unmount()
  }

  await clock.advance(60_000)
  const later = await $.ui.mount({ ...BAND, surface: 'vscode' })
  expect(await later.find({ type: 'Text', text: /reset za 2h 12m/ })).toBeDefined()
  await later.unmount()
})

test('a new session shows the limits another one stored', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.store(on, {
    'usage-limits-1': { takenAt: NOW - 1000, windows: [{ kind: 'five_hour', percent: 55, resetsAt: NOW + HOUR }] },
  })
  on('session.usage', () => ({ value: { startedAt: NOW, context: { window: 200_000 }, rateLimits: [] } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'vscode' })
  expect(await ui.find({ type: 'Text', text: /55%/ })).toBeDefined()
  await ui.unmount()
})
