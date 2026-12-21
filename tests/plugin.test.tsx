import type { On } from 'claude-code'
import type { Engine } from 'claude-code/testing'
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

const engine = (on: On, stored: Record<string, unknown> = {}, usage: object = USAGE, surfaces: string[] = [], { report = REPORT, env = {}, agents = [AGENT], isStoreOwn = false }: { report?: string; env?: Record<string, string>; agents?: object[]; isStoreOwn?: boolean } = {}) => {
  const opened: string[] = []
  const ran: string[] = []
  const set: Record<string, unknown> = {}
  const clock = mock.clock(on, { now: NOW })
  if (!isStoreOwn) mock.store(on, stored)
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
  /** How many times a breakdown was asked for. */
  const asked = { count: 0 }
  on('session.usage', (_, e) => {
    if (e.breakdown) asked.count += 1
    return { value: usage } as never
  })
  on('agent.list', () => ({ value: agents }) as never)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  /** The names of the commands registered. */
  const registered: string[] = []
  on('command.register', (_, e) => {
    registered.push(e.name)
    return { value: { command: e.name } }
  })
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
  return { clock, opened, ran, set, asked, registered }
}

test('the panel: percentages, agents, and a countdown, on every surface', async ($, on) => {
  const { clock, opened } = engine(on)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.settle()
  // Only `/helper` in the terminal opens it.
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

/** A press on a tab of the settings: a link in VS Code, a button elsewhere. */
const tab = (id: string, surface = 'vscode') =>
  (surface === 'vscode' ? { key: `section-${id}`, link: { href: `https://${id}.invalid` } } : { key: `section-${id}` }) as never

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
  await ui.press(tab('content'))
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
  // Today, 7 days, 30 days, the month, and all time.
  expect((await drawn(ui)).split('"$0.75"').length - 1).toBe(5)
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
    expect((await drawn(ui)).split('"-"').length).toBeGreaterThan(4)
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
      const heights = new Set<unknown>()
      for (const [section, key, text] of [['content', 'shown-details', '✓ '], ['look', 'warnings-normal', '✓ Normal 80/90%'], ['general', 'language-en', '✓ English']] as const) {
        await ui.press(tab(section, surface))
        const button = await ui.find({ key })
        expect(button?.text).toContain(text)
        heights.add((await ui.find({ key: 'rows' }))?.props['minHeight'])
        // VS Code underlines a button without a frame.
        expect(button?.props['plain']).toBeUndefined()
        // The bars are over the settings, whichever are shown.
        const all = await drawn(ui)
        expect(all.indexOf('Context')).toBeGreaterThan(-1)
        expect(all.indexOf('Context')).toBeLessThan(all.indexOf('section-general'))
      }
      expect(await ui.find({ key: 'warnings-normal' })).toBeUndefined()
      // The general group leads to the documentation.
      expect((await ui.find({ type: 'Link' }))?.props['href']).toBe('https://github.com/DamianWaleciuk/claude-helper#readme')
      // Every group is as high as the tallest, so nothing moves from one to another.
      expect(heights.size).toBe(1)
      expect([...heights][0]).toBeGreaterThan(5)
      await ui.unmount()
    }
  }
})

test('the minutes of the quiet row are in the words of the language', async ($, on) => {
  engine(on, { settings: { stateAlert: 'all', language: 'ja' } })
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  const ui = await $.ui.mount({ ...pane('settings'), surface: 'vscode' })
  await ui.press(tab('alerts'))
  expect((await ui.find({ key: 'done-5' }))?.text).toContain('5 分')
  expect((await ui.find({ key: 'done-5' }))?.text).not.toContain('min')
  await ui.unmount()
})

test('the group of alerts and advice holds the rows of the spec', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  const ui = await $.ui.mount({ ...pane('settings'), surface: 'vscode' })
  expect(await ui.find({ key: 'alerts-limits' })).toBeUndefined()
  await ui.press(tab('alerts'))
  // No group passes the 14 lines VS Code shows of a pane.
  expect((await ui.find({ key: 'rows' }))?.props['minHeight'] as number).toBeLessThanOrEqual(14)
  for (const key of ['alerts-limits', 'alerts-cache', 'state-off', 'state-waiting', 'state-all', 'done-1', 'done-5', 'done-15', 'alerts-stuck', 'stats-advice', 'stats-projects', 'context-advice', 'handoff-hints']) {
    expect(await ui.find({ key })).toBeDefined()
  }
  expect((await ui.find({ key: 'stats-projects' }))?.text).not.toContain('✓')
  await ui.press({ key: 'stats-projects' })
  expect((await ui.find({ key: 'stats-projects' }))?.text).toContain('✓')
  await ui.press({ key: 'state-waiting' })
  expect(await ui.find({ key: 'state-waiting' })).toBeDefined()
  expect(await ui.find({ key: 'done-5' })).toBeUndefined()
  await ui.unmount()
  // The terminal tells nothing of the state of Claude.
  const terminal = await $.ui.mount({ ...pane('settings'), surface: 'terminal' })
  await terminal.press(tab('alerts', 'terminal'))
  expect(await terminal.find({ key: 'alerts-stuck' })).toBeDefined()
  expect(await terminal.find({ key: 'state-all' })).toBeUndefined()
  expect(await terminal.find({ key: 'done-1' })).toBeUndefined()
  await terminal.unmount()
})

test('settings an older version left in the session do not break the panel', async ($, on) => {
  engine(on)
  on('state.get', (_, e, next) =>
    e.key === 'settings' ? ({ value: { value: { language: 'pl', hidden: [] }, version: 1 } } as never) : next(e))
  const ui = await $.ui.mount({ ...pane('settings'), surface: 'vscode' })
  expect((await ui.find({ key: 'section-look' }))?.text).toContain('Wygląd')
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
  await settings.press(tab('content'))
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
  await ui.press(tab('claude'))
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
  expect((await ui.find({ key: 'claude-model-sonnet' }))?.text).toContain('✓')
  await ui.press({ key: 'claude-autoCompact' })
  expect((await ui.find({ key: 'claude-autoCompact' }))?.text).not.toContain('✓')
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
  expect(toasts).toEqual(['Session · At this pace: runs out in 43m · /helper handoff keeps the state of the work'])
  expect(notes).toEqual([])
  await clock.advance(HOUR)
  expect(notes).toEqual(['Limits: Session: the limit is reset'])
  expect(toasts.length).toBe(1)
})

/** Two weeks of a store in which agents took 80% of the last one; January 10 is the day. */
const AGENTS_WEEKS = {
  'tokens-1': {
    '2026-01-01': { input: 10, output: 1, cache: 1, usd: 5 },
    '2026-01-03': { input: 10, output: 1, cache: 1, usd: 5 },
    '2026-01-08': { input: 10, output: 1, cache: 1, usd: 10, mainUsd: 2, agentsUsd: 8 },
  },
}
/** Limits far from running out, so that only the advice is said. */
const CALM = { ...USAGE, rateLimits: [{ kind: 'five_hour', percentUsed: 5, resetsAt: iso(NOW + 2 * HOUR) }, { kind: 'seven_day', percentUsed: 1, resetsAt: iso(NOW + 76 * HOUR) }] }
const adviceToasts = async ($: Engine, on: On, stored: Record<string, unknown>, usage: object = CALM, isStoreOwn = false) => {
  const { clock } = engine(on, stored, usage, ['terminal'], { report: '', isStoreOwn })
  const toasts: string[] = []
  on('ui.toast', (_, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  return { clock, toasts }
}

test('the advice of the week is the first line of the statistics, and is toasted in a weekly window', async ($, on) => {
  const { clock, toasts } = await adviceToasts($, on, AGENTS_WEEKS)
  await clock.advance(60_000)
  await clock.advance(60_000)
  expect(toasts).toEqual(['Agents took 80% of the week'])
  const ui = await $.ui.mount({ ...pane('stats'), surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /^This week: Agents took 80% of the week$/ })).toBeDefined()
  await ui.unmount()
})

test('a new weekly window toasts the advice again', async ($, on) => {
  // A store of our own, in which another session writes the limits of the next window.
  const stored: Record<string, unknown> = { ...AGENTS_WEEKS }
  const versions = new Map<string, number>()
  on('store.get', (_, e) => (e.isVersioned ? { value: stored[e.key], version: versions.get(e.key) ?? 0 } : { value: stored[e.key] }) as never)
  on('store.set', (_, e) => {
    const version = (versions.get(e.key) ?? 0) + 1
    versions.set(e.key, version)
    stored[e.key] = JSON.parse(JSON.stringify(e.value))
    return { value: { isSet: true, version } } as never
  })
  const { clock, toasts } = await adviceToasts($, on, {}, CALM, true)
  await clock.advance(60_000)
  expect(toasts).toEqual(['Agents took 80% of the week'])
  stored['usage-limits-1'] = { takenAt: NOW + 120_000, windows: [{ kind: 'seven_day', percent: 1, resetsAt: NOW + (76 + 168) * HOUR }] }
  await clock.advance(5 * 60_000)
  expect(toasts).toEqual(['Agents took 80% of the week', 'Agents took 80% of the week'])
})

test('an advice that fails to read never stops a limit alert', async ($, on) => {
  const soon = { ...USAGE, rateLimits: [{ kind: 'five_hour', percentUsed: 85, resetsAt: iso(NOW + HOUR) }, { kind: 'seven_day', percentUsed: 1, resetsAt: iso(NOW + 76 * HOUR) }] }
  const { clock } = engine(on, {}, soon, ['terminal'], { report: '', isStoreOwn: true })
  on('store.get', (_, e) => {
    if (e.key === 'tokens-1') throw new Error('damaged')
    return (e.isVersioned ? { value: undefined, version: 0 } : { value: undefined }) as never
  })
  on('store.set', () => ({ value: { isSet: true, version: 1 } }) as never)
  const toasts: string[] = []
  on('ui.toast', (_, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.advance(60_000)
  expect(toasts).toEqual(['Session · At this pace: runs out in 43m · /helper handoff keeps the state of the work'])
})

test('with the advice off nothing is drawn, toasted or claimed', async ($, on) => {
  // A store of our own, to see what is written to it.
  const stored: Record<string, unknown> = { ...AGENTS_WEEKS, settings: { hasAdvice: false } }
  const written: string[] = []
  on('store.get', (_, e) => (e.isVersioned ? { value: stored[e.key], version: 1 } : { value: stored[e.key] }) as never)
  on('store.set', (_, e) => {
    written.push(e.key)
    return { value: { isSet: true, version: 2 } } as never
  })
  const { clock, toasts } = await adviceToasts($, on, {}, CALM, true)
  await clock.advance(120_000)
  expect(toasts).toEqual([])
  const ui = await $.ui.mount({ ...pane('stats'), surface: 'terminal' })
  expect(await drawn(ui)).not.toContain('Agents took')
  await ui.unmount()
  expect(written.filter(key => key.startsWith('alerts'))).toEqual([])
})

test('a store of three days says nothing of the week', async ($, on) => {
  const three = { 'tokens-1': { '2026-01-08': { input: 1, output: 1, cache: 1, usd: 10, agentsUsd: 9 }, '2026-01-10': { input: 1, output: 1, cache: 1, usd: 10, agentsUsd: 9 } } }
  const { clock, toasts } = await adviceToasts($, on, three)
  await clock.advance(120_000)
  expect(toasts).toEqual([])
  const ui = await $.ui.mount({ ...pane('stats'), surface: 'terminal' })
  expect(await drawn(ui)).not.toContain('This week')
  await ui.unmount()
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

/** Turns that end in the directory `where.cwd` holds at the moment, each with the cost since the last. */
const projectEngine = (on: On, stored: Record<string, unknown>, where: { cwd: string; repo?: { root: string; name: string | null } }, isStoreOwn = false) => {
  const usage = { ...USAGE, cost: { usd: 0 } }
  const made = engine(on, stored, usage, [], { isStoreOwn })
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('session.cwd', () => ({ value: where.cwd }) as never)
  on('session.repo', () => ({ value: where.repo ? { ...where.repo, remote: null, internal: false } : null }) as never)
  const turn = { answer: '', durationMs: 1, isAborted: false, reason: 'answer', usage: { input_tokens: 1, cache_creation_input_tokens: 0, output_tokens: 1, cache_read_input_tokens: 0, model: 'm' } } as const
  return { ...made, usage, turn }
}

const ON = { settings: { hasProjects: true } }
/** What the pane of the statistics draws as the cells of the table of one project. */
const rowOf = async (ui: { drawn: () => Promise<unknown> }, name: string) => {
  const text = await drawn(ui)
  const at = text.indexOf(`"${name}"`)
  return at < 0 ? null : text.slice(at, at + 1500)
}

test('turns are counted by project, and a project is told by its name', async ($, on) => {
  const where = { cwd: 'C:\\work\\my app' }
  const { clock, usage, turn } = projectEngine(on, ON, where)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.settle()
  for (const [n, cost] of [[1, 1], [2, 2]] as const) {
    usage.cost.usd = cost
    await $.turn.complete({ ...turn, turnId: String(n) })
  }
  where.cwd = '/home/a/other/'
  usage.cost.usd = 5
  await $.turn.complete({ ...turn, turnId: '3' })
  const ui = await $.ui.mount({ ...pane('stats'), surface: 'vscode' })
  expect(await rowOf(ui, 'my app')).toContain('"$2.00"')
  expect(await rowOf(ui, 'other')).toContain('"$3.00"')
  // The shares are of the 30 days' cost, in the first table of projects.
  expect(await rowOf(ui, 'other')).toContain('"60%"')
  expect(await rowOf(ui, 'my app')).toContain('"40%"')
  await ui.unmount()
})

// Review Focus (2): two windows end turns together in one project, and both sums are in the store.
test('turns that end together in one project lose nothing', async ($, on) => {
  const { clock, usage, turn } = projectEngine(on, ON, { cwd: '/work/a' }, true)
  // A store of our own, versioned as the engine's is. Each read waits, so all the turns read before any writes: every one but the first must try again.
  const held = new Map<string, { value: unknown; version: number }>([['settings', { value: ON.settings, version: 1 }]])
  const later = async () => {
    for (let i = 0; i < 5; i += 1) await Promise.resolve()
  }
  on('store.get', async (_, e) => {
    await later()
    const one = held.get(e.key)
    return (e.isVersioned ? { value: one?.value, version: one?.version ?? 0 } : { value: one?.value }) as never
  })
  on('store.set', (_, e) => {
    const one = held.get(e.key)
    if (e.ifVersion !== undefined && e.ifVersion !== (one?.version ?? 0)) return { value: { isSet: false, version: one?.version ?? 0 } } as never
    const version = (one?.version ?? 0) + 1
    held.set(e.key, { value: JSON.parse(JSON.stringify(e.value)), version })
    return { value: { isSet: true, version } } as never
  })
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.settle()
  usage.cost.usd = 3
  await Promise.all(['1', '2', '3'].map(turnId => $.turn.complete({ ...turn, turnId })))
  // The cost goes to one turn, the tokens to every one: a dropped write shows in whatever order they ran.
  const projects = held.get('projects-1')?.value as Record<string, { days: Record<string, { input: number; output: number; usd: number }> }>
  expect(projects['/work/a']?.days['2026-01-10']).toMatchObject({ input: 3, output: 3, usd: 3 })
  // The hours are changed as safely: the cost of the turns is in the hour they ended in.
  expect((held.get('hours-1')?.value as Record<string, number[]>)['2026-01-10']?.[new Date(NOW).getHours()]).toBe(3)
  const ui = await $.ui.mount({ ...pane('stats'), surface: 'vscode' })
  // The cost is taken once between them; all three turns are in the one project.
  expect(await rowOf(ui, 'a')).toContain('"$3.00"')
  await ui.unmount()
})

// Review Focus (3): a store an older version left, or damaged, reads as nothing and throws nothing.
test('a damaged store of projects reads as nothing, and counting goes on', async ($, on) => {
  const { clock, usage, turn } = projectEngine(on, { 'projects-1': { a: 1, b: { name: 5, days: {} } }, ...ON }, { cwd: '/work/a' })
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.settle()
  const empty = await $.ui.mount({ ...pane('stats'), surface: 'vscode' })
  await empty.unmount()
  usage.cost.usd = 1
  await $.turn.complete({ ...turn, turnId: '1' })
  const ui = await $.ui.mount({ ...pane('stats'), surface: 'vscode' })
  expect(await rowOf(ui, 'a')).toContain('"$1.00"')
  await ui.unmount()
})

const SEVEN = Object.fromEntries(
  Array.from({ length: 7 }, (_, n) => [`k${n}`, { name: `proj-${n}`, days: { '2026-01-09': { input: 1, output: 1, cache: 1, usd: n + 1 } } }]),
)

test('with the setting off the statistics draw no table of projects', async ($, on) => {
  const { clock } = engine(on, { 'projects-1': SEVEN, settings: { hasProjects: false } })
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.settle()
  const ui = await $.ui.mount({ ...pane('stats'), surface: 'vscode' })
  expect(await drawn(ui)).not.toContain('proj-')
  await ui.unmount()
})

test('with it on the five heaviest are drawn by name and the rest in a row of the others', async ($, on) => {
  const { clock } = engine(on, { 'projects-1': SEVEN, ...ON })
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.settle()
  const ui = await $.ui.mount({ ...pane('stats'), surface: 'vscode' })
  const text = await drawn(ui)
  expect(text).toContain('"proj-6"')
  expect(text).toContain('"others"')
  expect(text).not.toContain('"proj-0"')
  // The month view draws the month's projects in a card of its own.
  expect(await ui.find({ type: 'Text', text: /^Projects · January 2026$/ })).toBeDefined()
  await ui.unmount()
})

const AT = new Date(NOW).getHours()
const FRIDAY = { 'tokens-1': { '2026-01-09': { input: 1, output: 1, cache: 1, usd: 4 } } }

test('a turn is counted in its hour, and the busy times are drawn from it', async ($, on) => {
  const { clock, usage, turn } = projectEngine(on, {}, { cwd: '/work/a' })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.settle()
  usage.cost.usd = 2
  await $.turn.complete({ ...turn, turnId: '1' })
  const terminal = await $.ui.mount({ ...pane('stats'), surface: 'terminal' })
  const text = await drawn(terminal)
  expect(text).toContain('["Busy times"]')
  expect(text).toContain('["8 weeks"]')
  expect(text).toContain(`Most: Saturday 100% · ${AT}-${(AT + 3) % 24} 100% · Weekend 100%`)
  // The weeks begin before the hours do, and the card says from when they are there.
  expect(text).toContain('Hours counted since 10 Jan')
  // In the terminal the columns are cells, with the names of the days under them.
  expect(text).toContain('Mon Tue Wed Thu Fri Sat Sun')
  expect(text).not.toContain('<svg')
  // A step back is this week alone, another the week before it, which has nothing; and forth again all of them.
  await terminal.press({ key: 'week-before' })
  expect(await drawn(terminal)).toContain('11 Jan"]')
  expect(await drawn(terminal)).not.toContain('["8 weeks"]')
  expect(await drawn(terminal)).toContain('Most: Saturday 100%')
  await terminal.press({ key: 'week-before' })
  expect(await drawn(terminal)).toContain('Most: -"')
  expect(await drawn(terminal)).toContain('Mon Tue Wed Thu Fri Sat Sun')
  await terminal.press({ key: 'week-after' })
  await terminal.press({ key: 'week-after' })
  expect(await drawn(terminal)).toContain('["8 weeks"]')
  await terminal.unmount()
  // In the apps each chart is one picture, which says what it shows.
  const app = await $.ui.mount({ ...pane('stats'), surface: 'vscode' })
  const pictures = (await drawn(app)).split('<svg').length - 1
  // The days of the week, the hours, and the calendar of the month.
  expect(pictures).toBe(3)
  expect(await drawn(app)).toContain('"alt":"Saturday 100%"')
  await app.unmount()
})

// Review Focus (2): days of a version that counted no hours still tell the days of the week.
test('with no hours counted yet the days of the week are drawn alone', async ($, on) => {
  const { clock } = engine(on, { ...FRIDAY, 'hours-1': { '2026-01-09': [1, 2] } })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.settle()
  const ui = await $.ui.mount({ ...pane('stats'), surface: 'terminal' })
  const text = await drawn(ui)
  expect(text).toContain('Most: Friday 100% · Weekend 0%"')
  expect(text).toContain('Hours are counted from today')
  await ui.unmount()
})

// Review Focus (4): nothing counted, nothing drawn.
test('the busy times are not drawn with no cost, nor with the setting off', async ($, on) => {
  const { clock } = engine(on, { ...FRIDAY, settings: { hasRhythm: false } })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.settle()
  const off = await $.ui.mount({ ...pane('stats'), surface: 'terminal' })
  expect(await drawn(off)).not.toContain('Busy times')
  await off.unmount()
})

test('the busy times are not drawn with no cost in the days', async ($, on) => {
  const { clock } = engine(on, {})
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.settle()
  const ui = await $.ui.mount({ ...pane('stats'), surface: 'terminal' })
  expect(await drawn(ui)).not.toContain('Busy times')
  await ui.unmount()
})

/** What the session says of itself, with the notifications and toasts it brings. */
const stateEngine = (on: On, surfaces: string[], stored: Record<string, unknown> = {}) => {
  const made = engine(on, stored, USAGE, surfaces)
  const notes: { text: string; title?: string; key?: string; delayMs?: number; untilBack?: boolean }[] = []
  const cancelled: string[] = []
  const toasts: string[] = []
  const order: string[] = []
  on('ui.notify', (_, e) => {
    order.push('notify')
    notes.push({ text: e.text, title: e.title, key: e.key, delayMs: e.delayMs, untilBack: e.untilBack })
    return { value: { isSent: true, channel: 'client' } } as never
  })
  on('session.state', (_, e) => ({ status: e.status }))
  on('ui.cancelNotify', (_, e) => {
    order.push('cancel')
    cancelled.push(e.key)
    return { value: undefined } as never
  })
  on('ui.toast', (_, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  return { ...made, notes, cancelled, toasts, order }
}

test('a turn of 16 minutes ends in one notification under one key, and a new turn takes it back', async ($, on) => {
  const { clock, notes, cancelled } = stateEngine(on, ['vscode'])
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await $.session.state({ status: 'busy' })
  await clock.advance(16 * 60_000)
  await $.session.state({ status: 'idle' })
  await clock.settle()
  expect(notes).toEqual([{ text: 'Claude is done', title: 'Claude', key: 'state', delayMs: 15_000, untilBack: true }])
  await $.session.state({ status: 'busy' })
  await clock.settle()
  expect(cancelled.at(-1)).toBe('state')
})

test('idle and then busy back to back: the cancel comes last', async ($, on) => {
  const { clock, order } = stateEngine(on, ['vscode'])
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await $.session.state({ status: 'busy' })
  await clock.advance(16 * 60_000)
  await Promise.all([$.session.state({ status: 'idle' }), $.session.state({ status: 'busy' })])
  await clock.settle()
  expect(order).toContain('notify')
  expect(order.at(-1)).toBe('cancel')
})

// Review Focus: the same raise twice, as after a reload with nothing heard, goes under one key.
test('a question under the same state twice goes under one key', async ($, on) => {
  const { clock, notes } = stateEngine(on, ['desktop'])
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.session.state({ status: 'busy' })
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  await clock.settle()
  await $.session.state({ status: 'waiting', waitingFor: 'input needed' })
  await clock.settle()
  await $.session.state({ status: 'waiting', waitingFor: 'input needed' })
  await clock.settle()
  expect(notes.map(one => `${one.key}: ${one.text}`)).toEqual(['state: Claude waits for your consent', 'state: Claude waits for your answer', 'state: Claude waits for your answer'])
})

const silent = (name: string, surfaces: string[], stored: Record<string, unknown>) =>
  test(name, async ($, on) => {
    const { clock, notes } = stateEngine(on, surfaces, stored)
    await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
    await $.session.state({ status: 'busy' })
    await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
    await clock.advance(2 * 60_000)
    await $.session.state({ status: 'idle' })
    await clock.settle()
    expect(notes).toEqual([])
  })
silent('on the terminal no notification is sent', ['terminal'], {})
silent('with the alert off no notification is sent', ['vscode'], { settings: { stateAlert: 'off' } })
silent('with no surface no notification is sent', [], {})

const NOT_JUDGED = "Auto mode's safety check did not answer, so Claude may stop or ask you before a tool call. It is Claude Code's check, not this plugin's. To change the mode: /helper settings → Claude Code."

/** An engine whose classifier gives `state.verdict` (changeable); only the word of the outage counts among the toasts. A plugin's own ask is covered by the domain test: the engine answers beneath, not as a plugin here. */
const stuckEngine = (on: On, surfaces: string[]) => {
  const { clock, toasts: said } = stateEngine(on, surfaces)
  const toasts = { get all() { return said.filter(one => one.startsWith("Auto mode's")) } }
  const state: { verdict: { decision: 'allow' | 'deny' | 'ask'; plugin?: string } } = { verdict: { decision: 'ask' } }
  on('tool.judge', () => state.verdict as never)
  return { clock, toasts, state }
}
const judgeOf = ($: { tool: { judge: (input: never) => Promise<{ decision: string }> } }) => (extra: object = {}) =>
  $.tool.judge({ tool: 'Bash', input: { command: 'ls' }, tool_use_id: 't1', ...extra } as never)

test('an unjudged call is told once, and its verdict is never changed', async ($, on) => {
  const s = stuckEngine(on, ['vscode'])
  const judge = judgeOf($ as never)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  expect((await judge()).decision).toBe('ask')
  await s.clock.settle()
  await s.clock.advance(61_000)
  expect((await judge()).decision).toBe('ask')
  await s.clock.advance(60 * 60_000)
  await judge()
  await s.clock.settle()
  expect(s.toasts.all).toEqual([NOT_JUDGED])
})

test('an unjudged call after the classifier judged again is told again', async ($, on) => {
  const s = stuckEngine(on, ['vscode'])
  const judge = judgeOf($ as never)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await judge()
  await s.clock.settle()
  s.state.verdict = { decision: 'allow' }
  expect((await judge()).decision).toBe('allow')
  s.state.verdict = { decision: 'ask' }
  await judge()
  await s.clock.settle()
  expect(s.toasts.all).toEqual([NOT_JUDGED, NOT_JUDGED])
})

test('an unjudged call of an agent tells nothing and ends nothing', async ($, on) => {
  const s = stuckEngine(on, ['vscode'])
  const judge = judgeOf($ as never)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await judge({ agentId: 'a1' })
  await s.clock.settle()
  expect(s.toasts.all).toEqual([])
  await judge()
  await s.clock.settle()
  s.state.verdict = { decision: 'allow' }
  await judge({ agentId: 'a1' })
  s.state.verdict = { decision: 'ask' }
  await judge()
  await s.clock.settle()
  expect(s.toasts.all).toEqual([NOT_JUDGED])
})

test('with the stuck alert off, an unjudged call tells nothing', async ($, on) => {
  const { clock, toasts } = stateEngine(on, ['vscode'], { settings: { hasStuckAlert: false } })
  on('tool.judge', () => ({ decision: 'ask' }) as never)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await $.tool.judge({ tool: 'Bash', input: {}, tool_use_id: 't1' } as never)
  await clock.settle()
  expect(toasts).toEqual([])
})

// What fills the context: the breakdown of the engine, as `/context` has it.
const BREAKDOWN = {
  autoCompactThreshold: 167_000,
  categories: [
    { id: 'system_tools', tokens: 15_000 }, { id: 'mcp_tools', tokens: 22_000 }, { id: 'skills', tokens: 3_000 },
    { id: 'memory_files', tokens: 2_000 }, { id: 'messages', tokens: 90_000 }, { id: 'free_space', tokens: 700_000 },
  ],
  mcpTools: [
    { name: 'mcp__linear__a', serverName: 'linear', tokens: 6_000, isLoaded: true },
    { name: 'mcp__linear__b', serverName: 'linear', tokens: 6_000, isLoaded: true },
    { name: 'mcp__linear__c', serverName: 'linear', tokens: 6_000, isLoaded: true },
    { name: 'mcp__github__issue', serverName: 'github', tokens: 4_000, isLoaded: true },
  ],
  memoryFiles: [{ path: 'C:\\work\\app\\CLAUDE.md', tokens: 1_200 }, { path: '/home/me/.claude/notes.md', tokens: 800 }],
  messageBreakdown: {
    toolResultTokens: 62_000,
    toolCallsByType: [{ name: 'Bash', resultTokens: 50_000 }, { name: 'Read', resultTokens: 12_000 }, { name: 'mcp__github__issue', resultTokens: 0 }],
  },
}
const contextEngine = (on: On, stored: Record<string, unknown> = {}) => {
  const usage = { ...USAGE, context: { ...USAGE.context, breakdown: BREAKDOWN } }
  return { ...engine(on, stored, usage), usage }
}

test('/helper context draws the parts and the advice, on every surface, narrow and wide', async ($, on) => {
  const { opened } = contextEngine(on)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await $.command.run({ command: 'helper', args: 'context' } as never)
  expect(opened).toContain('context')
  for (const surface of ['terminal', 'desktop', 'vscode'] as const) {
    for (const bodyColumns of [40, 160]) {
      const { props, ...rest } = pane('context')
      const ui = await $.ui.mount({ ...rest, props: { ...props, bodyColumns }, surface })
      const all = await drawn(ui)
      for (const text of ['Tool results', 'Conversation', 'MCP servers', 'Server linear: 18k tokens, not used in this conversation'])
        expect(all).toContain(text)
      // Narrow, there is no list of the largest: the advice and the parts are the one card that stands in 14 lines.
      for (const text of ['Largest', '"Bash"']) (bodyColumns < 120 ? expect(all).not : expect(all)).toContain(text)
      // The bar of the context is on top, and the pane has no more than the three items an advice leaves room for.
      expect(all.indexOf('23%')).toBeGreaterThan(-1)
      expect(all).not.toContain('"github"')
      await ui.unmount()
    }
  }
})

test('narrow, the pane keeps six parts and the advice under the bar, and no items', async ($, on) => {
  const extra = [{ id: 'custom_agents', tokens: 1_500 }, { id: 'system_prompt', tokens: 1_000 }]
  const usage = { ...USAGE, context: { ...USAGE.context, breakdown: { ...BREAKDOWN, categories: [...BREAKDOWN.categories, ...extra] } } }
  engine(on, {}, usage)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await $.command.run({ command: 'helper', args: 'context' } as never)
  const names = ['Conversation', 'Tool results', 'MCP servers', 'Built-in tools', 'Skills', 'Memory files', 'Agents', 'System prompt']
  const count = async (bodyColumns: number) => {
    const { props, ...rest } = pane('context')
    const ui = await $.ui.mount({ ...rest, props: { ...props, bodyColumns }, surface: 'vscode' })
    const all = await drawn(ui)
    await ui.unmount()
    return { all, shown: names.filter(name => all.includes(`"${name}"`)).length }
  }
  // Lines: the frame 3, the bar 1, the advice 2 and one for each part: 12 in the narrow whole, 14 are the most VS Code draws.
  const narrow = await count(40)
  expect(narrow.shown).toBe(6)
  expect(narrow.all).toContain('not used in this conversation')
  expect(narrow.all).not.toContain('Largest')
  expect((await count(160)).shown).toBe(8)
})

test('with the advice off the pane has five items and no advice', async ($, on) => {
  contextEngine(on, { settings: { hasContextAdvice: false } })
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await $.command.run({ command: 'helper', args: 'context' } as never)
  const ui = await $.ui.mount({ ...pane('context'), surface: 'vscode' })
  const all = await drawn(ui)
  expect(all).not.toContain('not used in this conversation')
  for (const name of ['Bash', 'linear', 'Read', 'github', 'CLAUDE.md']) expect(all).toContain(`"${name}"`)
  expect(all).not.toContain('notes.md')
  await ui.unmount()
})

test('a turn that ends reads the breakdown only with the pane open, and only of the main loop', async ($, on) => {
  const { asked, clock, usage } = contextEngine(on)
  on('turn.complete', (_, e) => ({ text: e.answer }))
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.settle()
  const turn = { answer: '', durationMs: 1, isAborted: false, reason: 'answer' } as const
  const before = asked.count
  await $.turn.complete({ ...turn, turnId: '1' })
  await clock.settle()
  // Closed: no breakdown for it.
  expect(asked.count).toBe(before)
  await $.command.run({ command: 'helper', args: 'context' } as never)
  const opening = asked.count
  expect(opening).toBeGreaterThan(before)
  await $.turn.complete({ ...turn, turnId: '2', agentId: 'a1' } as never)
  expect(asked.count).toBe(opening)
  usage.context.breakdown = { ...BREAKDOWN, messageBreakdown: { ...BREAKDOWN.messageBreakdown, toolCallsByType: [{ name: 'Grep', resultTokens: 9_000 }] } }
  await $.turn.complete({ ...turn, turnId: '3' })
  expect(asked.count).toBeGreaterThan(opening)
  const ui = await $.ui.mount({ ...pane('context'), surface: 'vscode' })
  expect(await drawn(ui)).toContain('"Grep"')
  await ui.unmount()
})

// The note of the work: `/helper handoff` asks, the next main turn is the note, `/helper resume` fills the box.
const NOTE_TEXT = 'Goal: ship 0.6. Next: tests.'
const HANDOFF_KEY = 'handoff-1'
const handoffEngine = (on: On, stored: Record<string, unknown>, where: { cwd: string } = { cwd: '/work/a' }, surfaces: string[] = ['vscode']) => {
  const usage = { ...USAGE, cost: { usd: 0 } }
  const { clock } = engine(on, stored, usage, surfaces)
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('session.cwd', () => ({ value: where.cwd }) as never)
  on('session.repo', () => ({ value: null }) as never)
  const toasts: string[] = []
  const submitted: string[] = []
  const filled: string[] = []
  const box = { isFilled: true, dropSubmit: false }
  on('ui.toast', (_, e) => {
    // The limits of USAGE are told too; here only the words of the note count.
    if (!e.text.includes('At this pace')) toasts.push(e.text)
    return { value: undefined }
  })
  on('prompt.submit', (_, e) => {
    if (box.dropSubmit) return { drop: 'a limit was reached' }
    submitted.push(e.text)
    return { text: e.text }
  })
  on('prompt.fill', (_, e) => {
    filled.push(e.text)
    return { isFilled: box.isFilled } as never
  })
  const turn = { answer: '', durationMs: 1, isAborted: false, reason: 'answer', usage: { input_tokens: 1, cache_creation_input_tokens: 0, output_tokens: 1, cache_read_input_tokens: 0, model: 'm' } } as const
  return { clock, toasts, submitted, filled, box, turn }
}
const limits = async ($: { command: { run: (e: never) => Promise<unknown> } }, args: string, clock?: { advance: (ms: number) => Promise<unknown> }) => {
  const { text } = (await $.command.run({ command: 'helper', args } as never)) as { text: string }
  // The test kit runs the command as another plugin's, which the engine will not let submit from inside it: the prompt then goes out on the next tick.
  await clock?.advance(10)

  return text
}

test('/helper handoff asks, and the answer of the next main turn is kept for the project', async ($, on) => {
  const where = { cwd: '/work/a' }
  const { clock, toasts, submitted, filled, turn } = handoffEngine(on, {}, where)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.settle()
  expect(await limits($, 'handoff', clock)).toBe('Asked Claude for a note of the work.')
  expect(submitted).toHaveLength(1)
  expect(submitted[0]).toContain('Write a handoff note')
  await $.turn.complete({ ...turn, turnId: '1', answer: NOTE_TEXT })
  expect(toasts).toContain('The note is saved. In a new conversation: /helper resume')
  // Only the turn that was asked for: a later one changes nothing.
  await $.turn.complete({ ...turn, turnId: '2', answer: 'something else' })
  where.cwd = '/work/b'
  expect(await limits($, 'resume')).toBe('There is no note for this project.')
  where.cwd = '/work/a'
  expect(await limits($, 'resume')).toBe('The note is in the prompt box.')
  expect(filled).toEqual([NOTE_TEXT])
})

// Review Focus: /helper handoff, then the turn is aborted, answers nothing, or an agent's turn ends first: no note is saved, and an older note stays.
test('an aborted turn, an empty answer and an agent first save no note, and the older note stays', async ($, on) => {
  const older = { '/work/a': { text: 'older', at: NOW, isUsed: false, isTold: true } }
  const { clock, toasts, filled, turn } = handoffEngine(on, { [HANDOFF_KEY]: older })
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.settle()
  await limits($, 'handoff', clock)
  await $.turn.complete({ ...turn, turnId: '1', answer: NOTE_TEXT, isAborted: true })
  expect(toasts).toContain('No note was saved: the turn gave none.')
  await limits($, 'handoff', clock)
  await $.turn.complete({ ...turn, turnId: '2', answer: '  \n ' })
  // An agent's turn ends first and saves nothing; the main one after it still does.
  await limits($, 'handoff', clock)
  await $.turn.complete({ ...turn, turnId: '3', agentId: 'agent-1', answer: 'agent says' } as never)
  expect(toasts.filter(text => text.startsWith('The note is saved'))).toEqual([])
  // So far the older note is the one the box gets.
  expect(await limits($, 'resume')).toBe('The note is in the prompt box.')
  expect(filled).toEqual(['older'])
  await $.turn.complete({ ...turn, turnId: '4', answer: NOTE_TEXT })
  expect(toasts.filter(text => text.startsWith('The note is saved'))).toHaveLength(1)
  expect(await limits($, 'resume')).toBe('The note is in the prompt box.')
  expect(filled).toEqual(['older', NOTE_TEXT])
})

test('/helper handoff while a turn runs asks nothing, and the running turn is no note', async ($, on) => {
  const { clock, toasts, submitted, turn } = handoffEngine(on, {})
  const info = { state: { status: 'busy' } }
  on('session.info', () => ({ value: info }) as never)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.settle()
  expect(await limits($, 'handoff', clock)).toBe('Claude is working: run /helper handoff when it is idle.')
  expect(submitted).toEqual([])
  await $.turn.complete({ ...turn, turnId: '1', answer: NOTE_TEXT })
  expect(toasts.filter(text => text.startsWith('The note is saved'))).toEqual([])
  info.state.status = 'idle'
  expect(await limits($, 'handoff', clock)).toBe('Asked Claude for a note of the work.')
  expect(submitted).toHaveLength(1)
})

test('a prompt that was dropped leaves no flag: the next turn is no note', async ($, on) => {
  const older = { '/work/a': { text: 'older', at: NOW, isUsed: false, isTold: true } }
  const { clock, toasts, filled, turn, box } = handoffEngine(on, { [HANDOFF_KEY]: older })
  box.dropSubmit = true
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.settle()
  await limits($, 'handoff', clock)
  await $.turn.complete({ ...turn, turnId: '1', answer: NOTE_TEXT })
  expect(toasts.filter(text => text.startsWith('The note is saved'))).toEqual([])
  await limits($, 'resume')
  expect(filled).toEqual(['older'])
})

test('a new session in the project tells of the note once, and /helper resume fills it once', async ($, on) => {
  const stored = { [HANDOFF_KEY]: { '/work/a': { text: NOTE_TEXT, at: NOW - 6 * 86_400_000, isUsed: false, isTold: false } } }
  const { clock, toasts, filled } = handoffEngine(on, stored)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.advance(10_000)
  expect(toasts.filter(text => text.includes('/helper resume'))).toEqual(['A note of the last work is kept: /helper resume'])
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.advance(10_000)
  expect(toasts.filter(text => text.includes('/helper resume'))).toHaveLength(1)
  expect(await limits($, 'resume')).toBe('The note is in the prompt box.')
  expect(filled).toEqual([NOTE_TEXT])
  expect(await limits($, 'resume')).toBe('There is no note for this project.')
})

test('another project sees no note, and a box that cannot take it keeps the note', async ($, on) => {
  const stored = { [HANDOFF_KEY]: { '/work/a': { text: NOTE_TEXT, at: NOW, isUsed: false, isTold: false } } }
  const where = { cwd: '/work/b' }
  const { clock, toasts, box } = handoffEngine(on, stored, where)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.advance(10_000)
  expect(toasts).toEqual([])
  expect(await limits($, 'resume')).toBe('There is no note for this project.')
  where.cwd = '/work/a'
  box.isFilled = false
  expect(await limits($, 'resume')).toBe('There is no room for the panel.')
  box.isFilled = true
  expect(await limits($, 'resume')).toBe('The note is in the prompt box.')
})

test('with the hints off no toast is made at the start, and both commands still work', async ($, on) => {
  const stored = { settings: { hasHandoff: false }, [HANDOFF_KEY]: { '/work/a': { text: NOTE_TEXT, at: NOW, isUsed: false, isTold: false } } }
  const { clock, toasts, filled, turn } = handoffEngine(on, stored)
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.advance(10_000)
  expect(toasts).toEqual([])
  expect(await limits($, 'resume')).toBe('The note is in the prompt box.')
  expect(filled).toEqual([NOTE_TEXT])
  await limits($, 'handoff', clock)
  await $.turn.complete({ ...turn, turnId: '1', answer: 'new note' })
  expect(await limits($, 'resume')).toBe('The note is in the prompt box.')
  expect(filled).toEqual([NOTE_TEXT, 'new note'])
})

// Review Focus: a store an older version left: no handoff-1, damaged values. Each reads as nothing, and nothing throws.
for (const [name, held] of [['none', undefined], ['a string', 'x'], ['damaged notes', { '/work/a': { text: 5 }, other: null }]] as const) {
  test(`a store with ${name} reads as no note, and nothing throws`, async ($, on) => {
    const { clock, toasts } = handoffEngine(on, held === undefined ? {} : { [HANDOFF_KEY]: held })
    await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
    await clock.advance(10_000)
    expect(toasts).toEqual([])
    expect(await limits($, 'resume')).toBe('There is no note for this project.')
  })
}

test('the toast of a limit that runs out has the hint, the expired cache has none, and it goes with the setting', async ($, on) => {
  const soon = { ...USAGE, rateLimits: [{ kind: 'five_hour', percentUsed: 85, resetsAt: iso(NOW + HOUR) }] }
  const { clock } = engine(on, { settings: { hasHandoff: false } }, soon, ['terminal'], { report: '' })
  const toasts: string[] = []
  on('ui.toast', (_, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.advance(60_000)
  expect(toasts).toEqual(['Session · At this pace: runs out in 43m'])
})

// The whole plugin: what no single feature pins.
test('settings with none of the new keys draw every pane, on every surface', async ($, on) => {
  engine(on, { settings: { language: 'en', hidden: [] } }, { ...USAGE, context: { ...USAGE.context, breakdown: BREAKDOWN } })
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  for (const surface of ['terminal', 'desktop', 'vscode'] as const) {
    for (const id of ['usage', 'stats', 'settings', 'context']) {
      const ui = await $.ui.mount({ ...pane(id), surface })
      expect((await drawn(ui)).length).toBeGreaterThan(50)
      await ui.unmount()
    }
  }
})

test('a session with nothing to draw on sends no notification or toast, claims nothing and saves no note unasked', async ($, on) => {
  const soon = { ...USAGE, rateLimits: [{ kind: 'five_hour', percentUsed: 85, resetsAt: iso(NOW + HOUR) }, { kind: 'seven_day', percentUsed: 1, resetsAt: iso(NOW + 76 * HOUR) }] }
  const written: string[] = []
  const { clock } = engine(on, { ...AGENTS_WEEKS }, soon, [], { report: '', isStoreOwn: true })
  const kept: Record<string, unknown> = { ...AGENTS_WEEKS }
  on('store.get', (_, e) => (e.isVersioned ? { value: kept[e.key], version: 0 } : { value: kept[e.key] }) as never)
  on('store.set', (_, e) => {
    written.push(e.key)
    kept[e.key] = JSON.parse(JSON.stringify(e.value))
    return { value: { isSet: true, version: 1 } } as never
  })
  const said: string[] = []
  on('ui.toast', (_, e) => {
    said.push(e.text)
    return { value: undefined }
  })
  on('ui.notify', (_, e) => {
    said.push(e.text)
    return { value: { isSent: true, channel: 'client' } } as never
  })
  on('session.state', (_, e) => ({ status: e.status }))
  on('tool.judge', () => ({ decision: 'ask' }) as never)
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('session.cwd', () => ({ value: '/work/a' }) as never)
  on('session.repo', () => ({ value: null }) as never)
  await $.session.start({ cwd: '/', surface: null, isInteractive: false })
  await $.session.state({ status: 'busy' })
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  await clock.advance(2 * 60_000)
  await $.session.state({ status: 'idle' })
  await $.tool.judge({ tool: 'Bash', input: {}, tool_use_id: 't1' } as never)
  // No `/helper handoff` was typed in it, so a turn that ends is no note.
  const turn = { answer: NOTE_TEXT, durationMs: 1, isAborted: false, reason: 'answer', turnId: '1', usage: { input_tokens: 1, cache_creation_input_tokens: 0, output_tokens: 1, cache_read_input_tokens: 0, model: 'm' } } as const
  await $.turn.complete(turn)
  await clock.advance(10 * 60_000)
  expect(said).toEqual([])
  expect(written).not.toContain('alerts-resets-1')
  expect(written).not.toContain(HANDOFF_KEY)
})

test('with no surface, /helper handoff still saves the note the person asked for', async ($, on) => {
  const { clock, turn, filled } = handoffEngine(on, {}, { cwd: '/work/a' }, [])
  await $.session.start({ cwd: '/', surface: null, isInteractive: false })
  await limits($, 'handoff', clock)
  await $.turn.complete({ ...turn, turnId: '1', answer: NOTE_TEXT })
  // The note is in the store: `/helper resume` reads it back.
  expect(await limits($, 'resume')).toBe('The note is in the prompt box.')
  expect(filled).toEqual([NOTE_TEXT])
})

test('with no surface, an unjudged call tells nothing, and the outage does not begin', async ($, on) => {
  const surfaces: string[] = []
  const { clock, toasts } = stateEngine(on, surfaces)
  const said = () => toasts.filter(one => one.startsWith('Auto mode'))
  on('tool.judge', () => ({ decision: 'ask' }) as never)
  await $.session.start({ cwd: '/', surface: null, isInteractive: false })
  await $.tool.judge({ tool: 'Bash', input: {}, tool_use_id: 't1' } as never)
  await clock.settle()
  expect(said()).toEqual([])
  // A surface joins later: the word is still told.
  surfaces.push('vscode')
  await clock.advance(1_000)
  await $.tool.judge({ tool: 'Bash', input: {}, tool_use_id: 't2' } as never)
  await clock.settle()
  expect(said()).toHaveLength(1)
})

// Review Focus (6): the plugin loads while the session waits, and `busy` was never heard.
test('idle with no busy heard before tells nothing', async ($, on) => {
  const { clock, notes } = stateEngine(on, ['vscode'])
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await $.session.state({ status: 'idle' })
  await clock.advance(5 * 60_000)
  await $.session.state({ status: 'idle' })
  await clock.settle()
  expect(notes).toEqual([])
})

test('/helper alone opens the settings in the terminal, and in the apps says the bars are above the prompt', async ($, on) => {
  const terminal = engine(on, {}, USAGE, ['terminal'])
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await terminal.clock.settle()
  expect(await limits($, '')).toBe('Opened.')
  expect(terminal.opened).toEqual(['settings'])
  terminal.opened.length = 0
  expect(await limits($, 'stats')).toBe('Opened.')
  expect(terminal.opened).toEqual(['stats'])
})

test('/helper alone in an app opens nothing', async ($, on) => {
  const { clock, opened } = engine(on, {}, USAGE, ['vscode'])
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })
  await clock.settle()
  opened.length = 0
  expect(await limits($, '')).toBe('The limits are above the prompt.')
  expect(opened).toEqual([])
})

test('/limits is the old name of /helper: both are registered and both open the settings', async ($, on) => {
  const terminal = engine(on, {}, USAGE, ['terminal'])
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await terminal.clock.settle()
  expect([...terminal.registered].sort()).toEqual(['helper', 'limits'])
  for (const command of ['helper', 'limits']) {
    terminal.opened.length = 0
    const { text } = (await $.command.run({ command, args: 'settings' } as never)) as { text: string }
    expect(text).toBe('Opened.')
    expect(terminal.opened).toEqual(['settings'])
  }
})
