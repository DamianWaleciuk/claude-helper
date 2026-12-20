import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
  import { RULE } from '../src/shared/theme/colors'

const NOW = Date.parse('2026-01-10T12:00:00Z')
const HOUR = 3_600_000
const iso = (ms: number) => new Date(ms).toISOString()
const USAGE = {
  startedAt: NOW - 65 * 60_000 - 30_000,
  context: { tokens: 45_000, window: 200_000, percent: 23, breakdown: { autoCompactThreshold: 167_000 } },
  rateLimits: [
    { kind: 'five_hour', percentUsed: 80, resetsAt: iso(NOW + 2 * HOUR) },
    { kind: 'seven_day', percentUsed: 10, resetsAt: iso(NOW + 76 * HOUR) },
  ],
  cost: { usd: 1.234 },
}
const pane = (requestId: string, agentId?: string) => ({
  plugin: 'session-helper', component: 'Pane', requestId,
  props: {
    title: '', isFocused: false, bodyColumns: 140, placement: 'inline',
    scroll: { offset: 0, bodyRows: 20 }, view: agentId === undefined ? {} : { agentId },
  },
} as const)
const AGENT = { id: 'a1', description: 'Look', type: 'Explore', status: 'running', contextWindowSize: 200_000, tokenCount: 120_000 }

/** As Claude Code prints a time: of this machine's clock. */
const told = (ms: number) => {
  const at = new Date(ms)
  return `${at.toLocaleString('en-US', { month: 'short' })} ${at.getDate()}, ${at.getHours()}:${String(at.getMinutes()).padStart(2, '0')}`
}
const REPORT = `Current session: 80% used · resets ${told(NOW + 2 * HOUR)} (UTC)
Current week (all models): 10% used · resets ${told(NOW + 76 * HOUR)} (UTC)
Current week (Fable): 12% used · resets ${told(NOW + 76 * HOUR)} (UTC)`
const CONFIG = [
  { key: 'autoCompact', label: 'Auto-compact', kind: 'boolean', value: true, isLocked: false },
  { key: 'tips', label: 'Show tips', kind: 'boolean', value: true, isLocked: true },
  { key: 'model', label: 'Model', kind: 'choice', value: 'opus', options: ['opus', 'sonnet'], isLocked: false },
  { key: 'theme', label: 'Theme', kind: 'choice', value: 'dark', options: ['dark', 'light'], isLocked: false },
]

const drawn = async (ui: { drawn: () => Promise<unknown> }) => JSON.stringify(await ui.drawn())

const engine = (on: On, stored: Record<string, unknown> = {}, usage: object = USAGE, surfaces: string[] = [], { report = REPORT, env = {}, agents = [AGENT] }: { report?: string; env?: Record<string, string>; agents?: object[] } = {}) => {
  const opened: string[] = []
  const ran: string[] = []
  const set: Record<string, unknown> = {}
  const clock = mock.clock(on, { now: NOW })
  mock.store(on, stored)
  mock.env(on, { CLAUDE_CODE_EXECPATH: 'claude.exe', ...env })
  on('process.run', (_, e) => {
    ran.push(e.argv.join(' '))
    const isUsage = e.argv.includes('/usage')
    return { value: { exitCode: 0, stdout: isUsage ? report : JSON.stringify({ email: 'a@b.c', subscriptionType: 'max' }), stderr: '' } } as never
  })
  on('config.list', () => ({ value: CONFIG.map(row => ({ ...row, value: set[row.key] ?? row.value })) }) as never)
  on('config.set', (_, e) => {
    set[e.key] = e.value
    return { value: e.value } as never
  })
  on('settings.read', () => ({ value: {} }) as never)
  on('session.model', () => ({ value: 'claude-opus-5-5[1m]' }) as never)
  on('command.run', (_, e) => {
    ran.push(`/${e.command} ${e.args}`)
    return { text: '' }
  })
  on('session.usage', () => ({ value: usage }) as never)
  on('agent.list', () => ({ value: agents }) as never)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'limits' } }))
  on('ui.open', (_, e) => {
    opened.push(e.id)
    return { value: { isPlaced: true } }
  })
  on('ui.close', (_, e) => {
    opened.push(`-${e.id}`)
    return { value: undefined } as never
  })
  on('session.surfaces', () => ({ value: surfaces }) as never)
  // The first pane opened is in front, the harder of the two ways.
  on('ui.panes', () => {
    const left = opened.filter((id, i) => !id.startsWith('-') && opened.lastIndexOf(`-${id}`) < i)
    return { value: [...new Set(left)].map((id, i) => ({ id, title: id, isShown: i === 0, isFocused: false, isPlaced: true })) } as never
  })
  return { clock, opened, ran, set }
}

test('the panel: percentages, agents, and a countdown, on every surface', async ($, on) => {
  const { clock, opened } = engine(on)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.settle()
  // Only `/limits` in the terminal opens it.
  expect(opened).toEqual([])
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...pane('usage'), surface })
    expect(await drawn(ui)).toContain('23%')
    // Under the bars, smaller: in VS Code that is a picture.
    for (const text of ['2h 0m', '×1']) expect(await drawn(ui)).toContain(text)
    expect(await ui.find({ type: 'Text', text: /^Fable$/ })).toBeDefined()
    await ui.unmount()
  }
  const viewed = await $.ui.mount({ ...pane('usage', 'a1'), surface: 'vscode' })
  expect(await drawn(viewed)).toContain('"120k/200k"')
  await viewed.unmount()
  await clock.advance(60_000)
  const later = await $.ui.mount({ ...pane('usage'), surface: 'vscode' })
  expect(await drawn(later)).toContain('"1h 59m"')
  await later.unmount()
})

test('the time of the session never breaks in two lines', async ($, on) => {
  const { clock } = engine(on)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.settle()
  for (const bodyColumns of [140, 60, 40, 20]) {
    const { props, ...rest } = pane('usage')
    const ui = await $.ui.mount({ ...rest, props: { ...props, bodyColumns }, surface: 'vscode' })
    expect(await ui.find({ type: 'Text', text: '1h\u00a05m' })).toBeDefined()
    await ui.unmount()
  }
})

test('the terminal keeps the own status line and opens no panel', async ($, on) => {
  const { clock, opened } = engine(on)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    const text = e.component === 'StatusLine' ? (e.props.text ?? '') : ''
    return <Text>{text.replace(/\x1b\[[\d;]+m/g, '') || 'none'}</Text>
  })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  expect(opened).toEqual([])
  const line = (maxRows: number) => ({
    plugin: 'session-helper', surface: 'terminal', component: 'StatusLine',
    props: { text: 'mine', isManaged: false, isWorking: false, maxRows, columns: 200 },
  } as const)
  const full = await $.ui.mount(line(5))
  const text = (await full.find({ type: 'Text' }))?.text ?? ''
  expect(text.startsWith('mine\nContext')).toBe(true)
  expect(text).toContain('Agents')
  expect(text.endsWith('Time 1h 5m')).toBe(true)
  await full.unmount()
  // It counts from the start of the session, not by the minutes of the clock.
  await clock.advance(30_000)
  const later = await $.ui.mount(line(5))
  expect((await later.find({ type: 'Text' }))?.text.endsWith('Time 1h 6m')).toBe(true)
  await later.unmount()
  const low = await $.ui.mount(line(1))
  expect((await low.find({ type: 'Text' }))?.text).toBe('mine')
  await low.unmount()
})

test('a language chosen in the settings changes the panel', async ($, on) => {
  const { clock, opened } = engine(on)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.settle()
  opened.push('settings')
  const ui = await $.ui.mount({ ...pane('settings'), surface: 'vscode' })
  await ui.press({ key: 'language-pl' })
  // The open pane gets its title in the new language.
  expect(opened).toEqual(['settings', 'settings'])
  expect(await ui.find({ type: 'Text', text: /^Tydzień$/ })).toBeDefined()
  await ui.press({ key: 'shown-weekly' })
  // The preview follows at once.
  expect(await ui.find({ type: 'Text', text: /^Tydzień$/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /^Kontekst$/ })).toBeDefined()
  await ui.unmount()
  const panel = await $.ui.mount({ ...pane('usage'), surface: 'vscode' })
  expect(await panel.find({ type: 'Text', text: /Kontekst/ })).toBeDefined()
  expect(await panel.find({ type: 'Text', text: /Tydzień/ })).toBeUndefined()
  await panel.unmount()
})

test('the statistics: auto-compact, pace, tokens and cost', async ($, on) => {
  const { clock } = engine(on)
  on('turn.complete', (_, e) => ({ text: e.answer }))
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.settle()
  const usage = { input_tokens: 1000, cache_creation_input_tokens: 2000, output_tokens: 500, cache_read_input_tokens: 90_000, model: 'm' }
  for (const turnId of ['1', '2'])
    await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId, reason: 'answer', usage })
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...pane('stats'), surface })
    for (const text of [/Auto-compact at 84% · 167k \(122k left\)/, /Session: runs out in 45m/, /lasts until the reset/, /^Plan: Max$/, /^6k$/, /^180k$/, /\$1\.23/])
      expect(await ui.find({ type: 'Text', text })).toBeDefined()
    await ui.unmount()
  }
})

test('the cost goes to the day once, less what a resumed session brought along', async ($, on) => {
  const usage = { ...USAGE, cost: { usd: 5 } }
  const { clock } = engine(on, {}, usage)
  on('turn.complete', (_, e) => ({ text: e.answer }))
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.settle()
  const turn = { answer: '', durationMs: 1, isAborted: false, reason: 'answer', usage: { input_tokens: 1, cache_creation_input_tokens: 0, output_tokens: 1, cache_read_input_tokens: 0, model: 'm' } } as const
  usage.cost.usd = 5.75
  await $.turn.complete({ ...turn, turnId: '1' })
  await $.turn.complete({ ...turn, turnId: '2' })
  const ui = await $.ui.mount({ ...pane('stats'), surface: 'vscode' })
  expect(await drawn(ui)).toContain('"$5.75"')
  // Today, 7 and 30 days, and the month.
  expect((await drawn(ui)).split('"$0.75"').length - 1).toBe(4)
  await ui.unmount()
})

test('tokens of every month: one steps back and forth, and what was spared is told', async ($, on) => {
  const one = (input: number) => ({ input, output: 1, cache: 2, saved: input / 10 })
  const days = { '2025-11': one(11_000), '2025-12-31': one(50_000), '2026-01-01': one(20_000), '2026-01-09': one(30_000) }
  const { clock } = engine(on, { 'tokens-1': days })
  on('tool.call', () => ({ result: { stdout: Array.from({ length: 100 }, (_, n) => `✓ adds the number ${n}`).join('\n'), stderr: '', interrupted: false } }) as never)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.settle()
  await $.tool.call({ tool: 'Bash', command: 'npm test' })
  for (const bodyColumns of [140, 40]) {
    const { props, ...rest } = pane('stats')
    const ui = await $.ui.mount({ ...rest, props: { ...props, bodyColumns }, surface: 'vscode' })
    expect(await ui.find({ type: 'Text', text: /^January 2026$/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /^Saved tokens$/ })).toBeDefined()
    const isSaid = async (text: string) => (await drawn(ui)).includes(text)
    // What the trimmed tests spared today, in this session too.
    expect((await drawn(ui)).match(/\b4\d\d\b/g)?.length).toBeGreaterThanOrEqual(2)
    // This month, and the one before, in which the last 7 days before the last 7 are too.
    expect([await isSaid('50k'), await isSaid('100k')]).toEqual([true, true])
    await ui.press({ key: 'month-after' })
    expect(await ui.find({ type: 'Text', text: /^January 2026$/ })).toBeDefined()
    await ui.press({ key: 'month-before' })
    expect(await ui.find({ type: 'Text', text: /^December 2025$/ })).toBeDefined()
    expect(await isSaid('11k')).toBe(true)
    await ui.press({ key: 'month-before' })
    await ui.press({ key: 'month-before' })
    expect(await ui.find({ type: 'Text', text: /^November 2025$/ })).toBeDefined()
    // Nothing was counted before it.
    expect((await drawn(ui)).split('–').length).toBeGreaterThan(5)
    await ui.press({ key: 'month-after' })
    await ui.press({ key: 'month-after' })
    await ui.unmount()
  }
})

test('a new session shows the limits another one stored', async ($, on) => {
  const windows = [{ kind: 'five_hour', percent: 5, resetsAt: NOW + HOUR }]
  engine(on, { 'usage-limits-1': { takenAt: NOW - 1000, windows } }, { startedAt: NOW, context: { window: 200_000 }, rateLimits: [] }, [], { report: '' })
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  const ui = await $.ui.mount({ ...pane('usage'), surface: 'vscode' })
  expect(await drawn(ui)).toContain('"1h 0m"')
  await ui.unmount()
})

test('in VS Code the limits are never a pane, whatever an older version saved or opened', async ($, on) => {
  const { clock, opened } = engine(on, { settings: { place: 'tab' } }, USAGE, ['vscode'])
  on('session.attach', (_, e) => ({ clientId: e.clientId }) as never)
  // Open since before the update.
  opened.push('usage')
  await $.session.start({ cwd: '/', surface: null, isInteractive: true })
  await clock.settle()
  expect(opened).toEqual(['usage', '-usage'])
  await $.session.attach({ clientId: 'c', surface: 'vscode' } as never)
  await clock.settle()
  expect(opened.length).toBe(2)
  const band = await $.ui.mount({ plugin: 'session-helper', component: 'AbovePrompt', surface: 'vscode', props: bandProps } as const)
  expect(await drawn(band)).toContain('"2h 0m"')
  await band.unmount()
})

test('in the desktop app the limits are above the prompt too, with no pane before the app joins nor after', async ($, on) => {
  const surfaces: string[] = []
  const { clock, opened } = engine(on, {}, USAGE, surfaces)
  on('session.attach', (_, e) => ({ clientId: e.clientId }) as never)
  await $.session.start({ cwd: '/', surface: null, isInteractive: true })
  await clock.settle()
  surfaces.push('desktop')
  await $.session.attach({ clientId: 'c', surface: 'desktop' } as never)
  await clock.settle()
  expect(opened).toEqual([])
  const band = await $.ui.mount({ plugin: 'session-helper', component: 'AbovePrompt', surface: 'desktop', props: bandProps } as const)
  expect(await drawn(band)).toContain('"2h 0m"')
  await band.press({ key: 'open-stats' })
  await band.press({ key: 'open-settings' })
  expect(opened).toEqual(['stats', 'settings'])
  await band.unmount()
})

test('the settings draw on every surface, narrow and wide', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    for (const bodyColumns of [40, 80, 160]) {
      const { props, ...rest } = pane('settings')
      const ui = await $.ui.mount({ ...rest, props: { ...props, bodyColumns }, surface })
      for (const text of [/^General$/, /^What is shown$/, /^Look$/, /^Preview$/]) expect(await ui.find({ type: 'Text', text })).toBeDefined()
      expect((await ui.find({ key: 'warnings-normal' }))?.text).toContain('● normal 80/90%')
      await ui.unmount()
    }
  }
})

test('settings an older version left in the session do not break the panel', async ($, on) => {
  engine(on)
  on('state.get', (_, e, next) =>
    e.key === 'settings' ? ({ value: { value: { language: 'pl', hidden: [] }, version: 1 } } as never) : next(e))
  const ui = await $.ui.mount({ ...pane('settings'), surface: 'vscode' })
  expect(await ui.find({ type: 'Text', text: /^Wygląd$/ })).toBeDefined()
  await ui.unmount()
  const bars = await $.ui.mount({ ...pane('usage'), surface: 'vscode' })
  expect(await bars.find({ type: 'Text' })).toBeDefined()
  await bars.unmount()
})

test('an account with no limit of a model shows none, nor a switch for it', async ($, on) => {
  const { clock, ran } = engine(on, {}, USAGE, [], { report: REPORT.split('\n').slice(0, 2).join('\n') })
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.settle()
  const ui = await $.ui.mount({ ...pane('usage'), surface: 'vscode' })
  expect(await drawn(ui)).toContain('80%')
  expect(await ui.find({ type: 'Text', text: /^Fable$/ })).toBeUndefined()
  await ui.unmount()
  const settings = await $.ui.mount({ ...pane('settings'), surface: 'vscode' })
  expect(await settings.find({ key: 'shown-weekly' })).toBeDefined()
  expect(await settings.find({ key: 'shown-models' })).toBeUndefined()
  await settings.unmount()
  // Once for all ticks of 5 minutes.
  await clock.advance(60_000)
  expect(ran.length).toBe(2)
  await clock.advance(240_000)
  expect(ran.length).toBe(4)
})

test('a child started for the figures starts no other', async ($, on) => {
  const { clock, ran } = engine(on, {}, USAGE, [], { env: { SESSION_HELPER_CHILD: '1' } })
  await $.session.start({ cwd: '/', surface: null, isInteractive: false })
  await clock.settle()
  expect(ran).toEqual([])
})

test('the settings change Claude Code itself, only on a press', async ($, on) => {
  const { clock, ran, set } = engine(on)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.settle()
  const ui = await $.ui.mount({ ...pane('settings'), surface: 'vscode' })
  expect(set).toEqual({})
  // Held by the organization, or not for this panel.
  expect(await ui.find({ key: 'claude-tips' })).toBeUndefined()
  expect(await ui.find({ key: 'claude-theme-dark' })).toBeUndefined()

  expect((await ui.find({ key: 'claude-window-140000' }))?.text).toContain('70% · 140k')
  expect(await ui.find({ type: 'Text', text: /^Auto-compact at 84% · 167k$/ })).toBeDefined()
  await ui.press({ key: 'claude-window-140000' })
  expect(ran.at(-1)).toBe('/autocompact 140000')
  await ui.press({ key: 'claude-window-auto' })
  expect(ran.at(-1)).toBe('/autocompact auto')
  await ui.press({ key: 'claude-model-sonnet' })
  expect((await ui.find({ key: 'claude-model-sonnet' }))?.text).toContain('●')
  await ui.press({ key: 'claude-autoCompact' })
  expect((await ui.find({ key: 'claude-autoCompact' }))?.text).toContain('☐')
  // No size to choose while it is off.
  expect(await ui.find({ key: 'claude-window-auto' })).toBeUndefined()
  expect(set).toEqual({ model: 'sonnet', autoCompact: false })
  await ui.unmount()
})

const bandProps = { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 12, bodyColumns: 120, scroll: { offset: 0, bodyRows: 12 }, view: {} }

test('in VS Code the limits are in the band, under other plugins, and move', async ($, on) => {
  const { clock, opened } = engine(on, {}, USAGE, ['vscode'])
  const seen: string[][] = []
  on('ui.render', { component: 'AbovePromptList' }, ($, e) => {
    const { Box } = $.ui.resolve(e)
    seen.push(e.props.rows.map(row => row.plugin))
    return <Box>{e.props.rows.map(row => row.tree)}</Box>
  })
  await $.session.start({ cwd: '/', surface: null, isInteractive: true })
  await clock.settle()
  expect(opened).toEqual([])

  const band = await $.ui.mount({ plugin: 'session-helper', component: 'AbovePrompt', surface: 'vscode', props: bandProps } as const)
  expect(await drawn(band)).toContain('"2h 0m"')
  await band.press({ key: 'open-stats', link: { href: 'https://stats.invalid' } } as never)
  expect(opened).toEqual(['stats'])
  await band.press({ key: 'open-stats', link: { href: 'https://stats.invalid' } } as never)
  expect(opened).toEqual(['stats', '-stats'])
  await band.unmount()

  const tree = { type: 'Box', props: {}, children: [] }
  const rows = ['session-helper', 'pets', 'music'].map(plugin => ({ plugin, tree }))
  const list = { plugin: 'session-helper', component: 'AbovePromptList', surface: 'vscode', props: { ...bandProps, rows } } as never
  await (await $.ui.mount(list)).unmount()
  expect(seen.at(-1)).toEqual(['pets', 'music', 'session-helper'])
  await clock.advance(2_000)
  const settings = await $.ui.mount({ ...pane('settings'), surface: 'vscode' })
  expect(await settings.find({ type: 'Text', text: /^pets → music → \[Limits\]$/ })).toBeDefined()
  await settings.press({ key: 'order-down' })
  await settings.press({ key: 'order-up' })
  await (await $.ui.mount(list)).unmount()
  expect(seen.at(-1)).toEqual(['pets', 'session-helper', 'music'])
  // A line to each neighbour.
  await clock.advance(2_000)
  const between = await $.ui.mount({ plugin: 'session-helper', component: 'AbovePrompt', surface: 'vscode', props: bandProps } as const)
  expect((await drawn(between)).split(`"${RULE}"`).length - 1).toBe(2)
  await between.unmount()
  await settings.unmount()
})

test('the statistics tell who spent what, and whose cache was written anew', async ($, on) => {
  const usage = { ...USAGE, cost: { usd: 1 } }
  const agents: object[] = []
  const { clock } = engine(on, {}, usage, [], { agents })
  on('turn.complete', (_, e) => ({ text: e.answer }))
  const tokens = { input_tokens: 1, cache_creation_input_tokens: 150_000, output_tokens: 1, cache_read_input_tokens: 0, ephemeral_5m_input_tokens: 150_000, ephemeral_1h_input_tokens: 0, model: 'm' }
  on('turn.step', async function* (_, e) {
    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn', usage: tokens } as never
  })
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.settle()
  const step = async (index: number) => {
    for await (const _ of $.turn.step({ turnId: 't', index, model: 'm', messageCount: 1, agentId: 'a1' })) void _
  }
  await step(0)
  await clock.advance(6 * 60_000)
  await step(1)
  agents.push({ ...AGENT, model: 'claude-opus-5-5', cost: { usd: 3 } })
  usage.cost.usd = 5
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: '1', reason: 'answer', usage: tokens })
  // Claude Code forgets an agent that ended.
  agents.length = 0
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...pane('stats'), surface })
    for (const text of [/^What used it up$/, /^Conversation$/, /^opus · Look$/, /^25%$/, /^75%$/, /^1× 150k$/, /^Agents: Today 75% · 7 days 75% · 30 days 75%$/])
      expect([surface, String(text), (await ui.find({ type: 'Text', text })) !== undefined]).toEqual([surface, String(text), true])
    await ui.unmount()
  }
})

const HELLO = { role: 'user' as const, text: 'Hello', toolUses: [] }

test('a compaction is told what to keep, unless the person said so or turned it off', async ($, on) => {
  const { clock } = engine(on)
  const asked: (string | undefined)[] = []
  on('session.compact', (_, e) => {
    asked.push(e.instructions)
    return { messages: e.messages }
  })
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.settle()
  await $.session.compact({ trigger: 'manual', messages: [HELLO] })
  await $.session.compact({ trigger: 'manual', messages: [HELLO], instructions: 'only the plan' })
  const ui = await $.ui.mount({ ...pane('settings'), surface: 'vscode' })
  await ui.press({ key: 'is-keeping' })
  await ui.unmount()
  await $.session.compact({ trigger: 'manual', messages: [HELLO] })
  expect(asked[0]).toContain('What holds')
  expect(asked.slice(1)).toEqual(['only the plan', undefined])
})

test('a limit that runs out is told once, and its reset by one window alone', async ($, on) => {
  const soon = { ...USAGE, rateLimits: [{ kind: 'five_hour', percentUsed: 85, resetsAt: iso(NOW + HOUR) }] }
  const { clock } = engine(on, {}, soon, ['terminal'], { report: '' })
  const toasts: string[] = []
  const notes: string[] = []
  on('ui.toast', (_, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  on('ui.notify', (_, e) => {
    notes.push(`${e.title}: ${e.text}`)
    return { value: { isSent: true, channel: 'client' } } as never
  })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.advance(60_000)
  expect(toasts).toEqual(['Session · At this pace: runs out in 43m'])
  expect(notes).toEqual([])
  await clock.advance(HOUR)
  expect(notes).toEqual(['Limits: Session: the limit is reset'])
  expect(toasts.length).toBe(1)
})

test('with alerts off, or nothing to draw on, no word is said', async ($, on) => {
  const soon = { ...USAGE, rateLimits: [{ kind: 'five_hour', percentUsed: 85, resetsAt: iso(NOW + HOUR) }] }
  const { clock } = engine(on, { settings: { hasLimitAlerts: false, hasCacheAlert: false } }, soon, ['terminal'], { report: '' })
  const said: string[] = []
  on('ui.toast', (_, e) => {
    said.push(e.text)
    return { value: undefined }
  })
  on('ui.notify', (_, e) => {
    said.push(e.text)
    return { value: { isSent: true, channel: 'client' } } as never
  })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.advance(HOUR + 60_000)
  expect(said).toEqual([])
})

test('an expired cache is told as the person begins to type, once', async ($, on) => {
  const usage = { ...USAGE, promptCache: { isWarm: true, expiresAt: NOW, ttl: '1h', recacheTokens: 170_000 } }
  const { clock } = engine(on, {}, usage)
  const toasts: string[] = []
  on('ui.toast', (_, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  on('prompt.edit', (_, e) => ({ text: `${e.text}${e.inputText}`, cursor: 1 }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  // The kit raises it, though its types do not list it.
  const { edit } = $.prompt as unknown as { edit: (e: object) => Promise<{ text: string }> }
  const type = async () => {
    const box = await edit({ origin: { kind: 'composer' }, text: '', cursor: 0, start: 0, end: 0, inputText: 'a' })
    await clock.settle()
    return box
  }
  expect((await type()).text).toBe('a')
  expect(toasts).toEqual([])
  usage.promptCache.isWarm = false
  await type()
  await type()
  expect(toasts).toEqual(['The prompt cache expired: your next message writes 170k tokens again.'])
})
