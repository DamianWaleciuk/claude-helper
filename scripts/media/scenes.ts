/** The pictures of the README. The bars, the panes and their words are the plugin's own; the figures and the conversation are made up. */
import { barPicture } from '../../src/features/usage/presentation/bar'
import { heatOf } from '../../src/features/usage/domain/usage'
import { lookOf } from '../../src/features/usage/presentation/look'
import { DEFAULT_SETTINGS, THRESHOLDS } from '../../src/shared/settings/settings'
import { PALETTES } from '../../src/shared/theme/colors'
import type { Tone } from '../../src/shared/theme/colors'
import { MINUTE } from '../../src/shared/time'
import { drawAnsi, drawApp } from './elements'
import type { Pointer } from './elements'
import { openHost } from './host'
import type { Figures, Host, Node } from './host'
import { CHAR } from './style'

export type Scene = {
  width: number
  height: number
  /** Where it is written, from the root. */
  path: string
  /** A scene of no length is a still picture. */
  lengthMs: number
  /** The page at a moment; asked for one after the other. */
  draw: (ms: number) => Promise<string>
}

const BUSY: Figures = { tokens: 96_000, session: 64, week: 38, fable: 12, agents: [] }
const ease = (ms: number, from: number, to: number) => {
  const way = Math.min(1, Math.max(0, (ms - from) / (to - from)))
  return way * way * (3 - 2 * way)
}
const between = (a: number, b: number, way: number, step = 1) => Math.round((a + (b - a) * way) / step) * step

type Line = readonly [ms: number, html: string]
const shownOf = (lines: readonly Line[], ms: number) => lines.filter(([from]) => from <= ms).map(([, html]) => html).join('')

const COLUMNS = 126
const ROWS = 21
/** What is under the prompt: a status line of the person's own, then the bars, then the hints of Claude Code, all two cells in. */
const INDENT = 2
const OWN_STATUS = 'checkout │ main │ Opus 5.5'
const HINT = '  <span class="accent">⏵⏵ auto mode on</span> <span class="faint">(shift+tab to cycle)</span>'
const TITLE = '<div class="title"><i style="left:12px;background:#ff5f57"></i><i style="left:28px;background:#febc2e"></i><i style="left:44px;background:#28c840"></i>claude</div>'
const row = (html = ' ') => `<div class="row">${html}</div>`
const did = (what: string, result: string) => row() + row(`<span class="good">●</span> ${what}`) + row(`<span class="faint">  ⎿  ${result}</span>`)
const ASKED = 'split the checkout into steps and test each one'

/** A long turn: the context fills, agents come and go, auto-compact runs. */
const terminal = async (): Promise<Scene> => {
  const host = await openHost('terminal', BUSY)
  const talk: Line[] = [
    [0, row(`<span class="said">❯ ${ASKED} </span>`)],
    [900, did('<b>Read</b>(src/checkout/Checkout.tsx)', 'Read 412 lines')],
    [2_600, did('<b>Explore</b>(Find every use of the checkout)', 'Running in the background')],
    [5_600, did('<b>Update</b>(src/checkout/steps/Payment.tsx)', 'Added 86 lines')],
    [8_400, did('<b>Bash</b>(npm test)', '61 passed')],
    [10_800, row() + row('<span class="faint">✻ Conversation compacted</span>')],
    [12_000, row() + row('● The checkout is in three steps, each with tests of its own.')],
  ]
  return {
    path: 'media/terminal.gif', width: (COLUMNS + 2) * CHAR.width, height: ROWS * CHAR.height + 40, lengthMs: 15_000,
    async draw(ms) {
      const tokens = ms < 10_800 ? between(96_000, 166_000, ease(ms, 600, 10_200), 1000) : 31_000
      const agents = ms > 2_600 && ms < 8_000 ? [{ name: 'a', tokens: between(8_000, 74_000, ease(ms, 2_600, 7_600), 1000) }, { name: 'b', tokens: 5_000 }] : []
      await host.show({ tokens, agents, session: between(64, 73, ease(ms, 600, 12_000)), week: between(38, 40, ease(ms, 600, 12_000)), fable: 12 }, between(0, 9, Math.min(1, ms / 12_000)) * MINUTE)
      const { text } = (await host.draw('StatusLine', { text: OWN_STATUS, columns: COLUMNS - INDENT, maxRows: 5 })) as { text: string }
      const spinner = ms < 12_000 ? row() + row(`<span class="accent">${'✻✽✢·✢✽'[Math.floor(ms / 200) % 6]} Working…</span> <span class="faint">(esc to interrupt)</span>`) : ''
      return `${TITLE}<div class="terminal" style="height:${ROWS * CHAR.height + 4}px"><div class="talk">${shownOf(talk, ms)}${spinner}<div class="rule"></div>${row('❯ <span class="cursor"> </span>')}<div class="rule"></div>${text.split('\n').map(line => row(' '.repeat(INDENT) + drawAnsi(line))).join('')}${row(HINT)}</div></div>`
    },
  }
}

type Press = readonly [ms: number, key: string]
/** How long the pointer is there before it presses, and how long the ring shows and it stays. */
const AIM_MS = 900
const RING_MS = 300
const STAY_MS = 600

/** Presses in their time, each once, and tells where the pointer is. */
const presser = (presses: readonly Press[]) => {
  let next = 0
  return async (ms: number, host: Host, tree: () => Promise<unknown>): Promise<Pointer | undefined> => {
    for (let press = presses[next]; press !== undefined && press[0] <= ms; press = presses[next]) {
      next += 1
      await host.press(await tree(), press[1])
    }
    const near = presses.find(([at]) => ms >= at - AIM_MS && ms < at + STAY_MS)
    return near && { key: near[1], isPressing: ms >= near[0] && ms < near[0] + RING_MS }
  }
}

const PANEL_COLUMNS = 112
const pane = (bodyColumns: number) => ({ bodyColumns, placement: 'inline' })
const PLUG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 2v6M15 2v6M6 8h12v3a6 6 0 0 1-12 0zM12 17v5"/></svg>'
/** A pane as VS Code frames it. */
const framed = (title: string, html: string) => `<div class="band"><div class="head">${PLUG}${title}<small>From the session-helper plugin</small><i>✕</i></div>${html}</div>`

/** The window from its full width to a narrow one and back, as a share of the way, and the pixels of a column in it. */
const NARROW = { from: 13_000, at: 16_000, until: 18_000, to: 20_500, columns: 42 }
const COLUMN = 7.2

/** VS Code: the bars above the prompt, the statistics a press away, and a window that gets narrow. */
const panel = async (): Promise<Scene> => {
  const host = await openHost('vscode', { ...BUSY, tokens: 118_000 })
  const talk: Line[] = [
    [0, `<div class="asked">${ASKED}</div><div class="step"><b>Read</b> <code>src/checkout/Checkout.tsx</code></div>`],
    [1_400, '<div class="step"><b>Edit</b> <code>src/checkout/steps/Payment.tsx</code></div>'],
    [3_200, '<div class="step"><b>Bash</b> <code>npm test</code><br><span class="faint">61 passed</span></div>'],
    [4_200, '<div>The checkout is in three steps, each with tests of its own.</div>'],
  ]
  const press = presser([[5_800, 'open-stats'], [11_200, 'open-stats']])
  return {
    path: 'media/panel.gif', width: 860, height: 800, lengthMs: 21_500,
    async draw(ms) {
      await host.show({ ...BUSY, tokens: between(118_000, 149_000, ease(ms, 500, 4_200), 1000), session: between(64, 71, ease(ms, 500, 4_200)) }, ms)
      const columns = between(PANEL_COLUMNS, NARROW.columns, ease(ms, NARROW.from, NARROW.at) - ease(ms, NARROW.until, NARROW.to))
      const bars = () => host.draw('AbovePrompt', { bodyColumns: columns, hasSurvey: false })
      const pointer = await press(ms, host, bars)
      const stats = host.panes.has('stats') ? framed('Statistics', drawApp(await host.draw('Pane', pane(PANEL_COLUMNS), 'stats'))) : ''
      return `<div class="panel" style="height:800px;width:${860 - (PANEL_COLUMNS - columns) * COLUMN}px"><div class="tab">Claude Code</div><div class="talk">${shownOf(talk, ms)}</div>${stats}<div class="band">${drawApp(await bars(), pointer)}</div><div class="ask faint">Ask Claude…</div></div>`
    },
  }
}

/** The settings, pressed through, with the preview that follows. */
const settings = async (): Promise<Scene> => {
  const FIGURES = { ...BUSY, agents: [{ name: 'a', tokens: 52_000 }] }
  const host = await openHost('vscode', FIGURES)
  const rows = ['session-helper', 'sidelings', 'music'].map(plugin => ({ plugin }))
  const press = presser([[1_300, 'section-look'], [2_800, 'colors-blue'], [4_300, 'section-content'], [5_800, 'percentage-remaining'], [7_300, 'percentage-used'], [8_800, 'section-general'], [10_300, 'language-ja'], [12_000, 'language-en'], [13_500, 'section-look'], [15_000, 'colors-green'], [16_500, 'section-general']])
  const draw = () => host.draw('Pane', pane(130), 'settings')
  return {
    path: 'media/settings.gif', width: 1040, height: 388, lengthMs: 17_600,
    async draw(ms) {
      const pointer = await press(ms, host, draw)
      // The band tells the settings which plugins are in it.
      await host.draw('AbovePromptList', { rows })
      await host.show(FIGURES, ms)
      return `<div class="panel" style="height:388px;padding-top:14px">${framed('Settings', drawApp(await draw(), pointer))}</div>`
    },
  }
}

/** What the breakdown of Claude Code holds in the picture of the context: all eight parts, and a server that nothing used. */
const BREAKDOWN = {
  categories: [
    { id: 'messages', tokens: 71_000 },
    { id: 'system_tools', tokens: 14_200 },
    { id: 'mcp_tools', tokens: 17_500 },
    { id: 'mcp_instructions', tokens: 600 },
    { id: 'skills', tokens: 4_200 },
    { id: 'memory_files', tokens: 6_300 },
    { id: 'custom_agents', tokens: 1_900 },
    { id: 'system_prompt', tokens: 3_200 },
  ],
  mcpTools: [
    { name: 'mcp__figma__get_design', serverName: 'figma', tokens: 6_000, isLoaded: true },
    { name: 'mcp__figma__use_figma', serverName: 'figma', tokens: 3_500, isLoaded: true },
    { name: 'mcp__context7__query-docs', serverName: 'context7', tokens: 8_000, isLoaded: true },
  ],
  memoryFiles: [{ path: '/work/checkout/CLAUDE.md', tokens: 3_900 }, { path: '/home/me/.claude/CLAUDE.md', tokens: 2_400 }],
  messageBreakdown: {
    toolResultTokens: 38_000,
    toolCallsByType: [{ name: 'Bash', resultTokens: 21_000 }, { name: 'Read', resultTokens: 12_000 }, { name: 'Grep', resultTokens: 5_000 }, { name: 'mcp__context7__query-docs', resultTokens: 1_500 }],
  },
}

/** What fills the context, in the 14 lines VS Code gives a pane, at its widest. */
const context = async (): Promise<Scene> => {
  const host = await openHost('vscode', { ...BUSY, tokens: 118_000 }, {}, BREAKDOWN)
  await host.command('context')
  return {
    path: 'media/context.png', width: 1040, height: 272, lengthMs: 0,
    draw: async () => `<div class="panel" style="height:272px;padding-top:14px">${framed('Context', drawApp(await host.draw('Pane', pane(130), 'context')))}</div>`,
  }
}

/** The cards of the statistics, in the order they are drawn: tokens, who used them, context, pace; busy times, saved, month, cost. */
const cardsOf = (node: unknown): Node[] => {
  if (Array.isArray(node)) return node.flatMap(cardsOf)
  if (typeof node !== 'object' || node === null) return []
  const { props, children } = node as Node
  return props['borderStyle'] === 'round' ? [node as Node] : cardsOf(children)
}
const CARDS = { used: 0, spending: 1, context: 2, pace: 3, busy: 4, saved: 5, month: 6, cost: 7 } as const
const SHELF = { gap: 14, edge: 14 }

/** A part of the statistics for the README: some of their cards, in columns of a width each, as the wide pane draws them. */
const shelf = (path: string, height: number, widths: readonly number[], pick: (host: Host, cards: () => Promise<string[]>) => Promise<string[][]>) => async (): Promise<Scene> => {
  const host = await openHost('vscode', { ...BUSY, tokens: 118_000 })
  await host.command('stats')
  const tree = () => host.draw('Pane', pane(130), 'stats')
  const columns = await pick(host, async () => cardsOf(await tree()).map(card => drawApp(card)))
  const width = widths.reduce((sum, one) => sum + one, 0) + (widths.length - 1) * SHELF.gap + 2 * SHELF.edge
  const page = columns.map((cards, at) => `<div style="width:${widths[at]}px;flex-shrink:0;display:flex;flex-direction:column;gap:${SHELF.gap}px">${cards.join('')}</div>`).join('')
  return {
    path, width, height, lengthMs: 0,
    draw: async () => `<div class="panel" style="height:${height}px;flex-direction:row;align-items:flex-start;gap:${SHELF.gap}px;padding:${SHELF.edge}px;box-sizing:border-box">${page}</div>`,
  }
}

const at = (cards: readonly string[], name: keyof typeof CARDS) => cards[CARDS[name]] ?? ''
const statsTokens = shelf('media/stats-tokens.png', 238, [420, 380, 380], async (_, cards) => {
  const all = await cards()
  return [[at(all, 'used')], [at(all, 'saved')], [at(all, 'cost')]]
})
const statsSpending = shelf('media/stats-spending.png', 220, [560, 420], async (_, cards) => {
  const all = await cards()
  return [[at(all, 'spending')], [at(all, 'pace'), at(all, 'context')]]
})
/** All the weeks together, and beside them one week alone: two steps back, as this week has only begun. */
const statsBusy = shelf('media/stats-busy.png', 256, [320, 320], async (host, cards) => {
  const together = at(await cards(), 'busy')
  for (const _ of [1, 2]) await host.press(await host.draw('Pane', pane(130), 'stats'), 'week-before')
  return [[together], [at(await cards(), 'busy')]]
})
const statsMonth = shelf('media/stats-month.png', 329, [320], async (_, cards) => [[at(await cards(), 'month')]])

/** The group of the settings for alerts and advice. */
const alerts = async (): Promise<Scene> => {
  const host = await openHost('vscode', BUSY)
  const press = presser([[0, 'section-alerts']])
  const draw = () => host.draw('Pane', pane(130), 'settings')
  return {
    path: 'media/alerts.png', width: 1040, height: 424, lengthMs: 0,
    async draw(ms) {
      await press(ms, host, draw)
      await host.draw('AbovePromptList', { rows: [{ plugin: 'session-helper' }] })
      await host.show(BUSY, ms)
      return `<div class="panel" style="height:424px;padding-top:14px">${framed('Settings', drawApp(await draw()))}</div>`
    },
  }
}

/** The desktop app: the bars over the prompt. */
const desktop = async (): Promise<Scene> => {
  const host = await openHost('desktop', BUSY)
  const talk: Line[] = [
    [0, `<div class="asked">${ASKED}</div><div>I will start with the parts that hold state.</div>`],
    [1_400, '<div class="step"><b>Read</b> <code>src/checkout/Checkout.tsx</code></div>'],
    [3_000, '<div class="step"><b>Edit</b> <code>src/checkout/steps/Payment.tsx</code></div>'],
    [5_400, '<div class="step"><b>Bash</b> <code>npm test</code> <span class="faint">61 passed</span></div>'],
    [7_000, '<div>The checkout is in three steps, each with tests of its own.</div>'],
  ]
  return {
    path: 'media/desktop.gif', width: 900, height: 440, lengthMs: 10_000,
    async draw(ms) {
      await host.show({ ...BUSY, tokens: between(96_000, 152_000, ease(ms, 600, 7_000), 1000), session: between(64, 72, ease(ms, 600, 7_000)) }, ms)
      const bars = drawApp(await host.draw('AbovePrompt', { bodyColumns: 90, hasSurvey: false }))
      return `<div class="app" style="height:440px"><div class="side"><b>Split the checkout</b><span>Fix the login loop</span><span>Dark theme</span><span>Release notes</span></div><div class="main"><div class="talk">${shownOf(talk, ms)}</div><div class="widget">${bars}</div><div class="ask faint">Reply to Claude…</div></div></div>`
    },
  }
}

/** The band shared with another plugin, and the line between them. */
const neighbours = async (): Promise<Scene> => {
  const figures = { ...BUSY, session: 86 }
  const host = await openHost('vscode', figures)
  await host.draw('AbovePromptList', { rows: [{ plugin: 'other' }, { plugin: 'session-helper' }] })
  await host.show(figures, 1)
  return {
    path: 'media/neighbours.png', width: 860, height: 188, lengthMs: 0,
    draw: async () => `<div class="panel" style="height:188px;padding-top:14px"><div class="band"><div class="faint" style="height:30px">♪ Another plugin</div>${drawApp(await host.draw('AbovePrompt', { bodyColumns: PANEL_COLUMNS, hasSurvey: false }))}</div><div class="ask faint">Ask Claude…</div></div>`,
  }
}

/** What the colours and the line say. */
const bars = async (): Promise<Scene> => {
  const look = lookOf(DEFAULT_SETTINGS)
  const line = (percent: number, heat: number, marker: number | null, words: string) =>
    `<div class="line">${drawApp({ type: 'Svg', props: barPicture({ percent, heat, marker, cells: 30, ...look }), children: [] })}<span>${words}</span></div>`
  return {
    path: 'media/bars.png', width: 560, height: 204, lengthMs: 0,
    draw: async () => `<div class="sheet">${line(42, 0, null, 'Plenty left')}${line(82, heatOf(82, THRESHOLDS.normal), null, 'From 80%: on its way to red')}${line(87, heatOf(87, THRESHOLDS.normal), null, 'Closer')}${line(93, 1, null, 'From 90%: nearly used up')}${line(38, 0, 84, 'The red line is where auto-compact starts')}</div>`,
  }
}

const icon = async (): Promise<Scene> => {
  const { ok, warning, error } = PALETTES.green
  const bar = ({ used, rest }: Tone, share: number) => `<i style="background:${rest.ground}"><b style="width:${share}%;background:${used.ground}"></b></i>`
  return { path: '.claude-plugin/icon.png', width: 512, height: 512, lengthMs: 0, draw: async () => `<div class="icon">${bar(ok, 46)}${bar(warning, 72)}${bar(error, 90)}</div>` }
}

const social = async (): Promise<Scene> => {
  const host = await openHost('vscode', { ...BUSY, tokens: 128_000 })
  return {
    path: 'media/social.png', width: 640, height: 320, lengthMs: 0,
    draw: async () => `<div class="social"><div><h1>Session Helper</h1><p>Context, limits and their resets, always in sight.<br>In the terminal, the desktop app and VS Code.</p></div><div class="bars">${drawApp(await host.draw('Pane', pane(74), 'usage'))}</div></div>`,
  }
}

export const SCENES: Readonly<Record<string, () => Promise<Scene>>> = { terminal, panel, desktop, settings, context, 'stats-tokens': statsTokens, 'stats-spending': statsSpending, 'stats-busy': statsBusy, 'stats-month': statsMonth, alerts, neighbours, bars, icon, social }
