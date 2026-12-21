/** Runs the whole plugin on made-up figures, as Claude Code would, and gives what it draws. */
import type { RenderSurface } from 'claude-code'

import { register } from '../../hooks/register'
import type { Settings } from '../../src/shared/settings/settings'
import { HOUR, MINUTE } from '../../src/shared/time'

export type Node = { type: string; props: Readonly<Record<string, unknown>>; children: readonly unknown[] }
/** The figures at a moment. */
export type Figures = {
  tokens: number
  session: number
  week: number
  fable: number
  agents: readonly { name: string; tokens: number }[]
}

const START = new Date(2026, 0, 12, 10, 0).getTime()
const RESETS = { session: START + 2 * HOUR + 14 * MINUTE, week: START + 76 * HOUR }
const WINDOW = 200_000
const COMPACT_AT = 167_000
const ELEMENTS = Object.fromEntries(['Box', 'Text', 'Button', 'Svg', 'Markdown', 'Link'].map(name => [name, name]))
const CONFIG = [
  ...['autoCompact', 'idleCompaction', 'autoContinueAtUsageLimit', 'turnDuration', 'tips'].map(key => ({ key, value: true })),
  { key: 'promptSuggestionEnabled', value: false },
  { key: 'model', value: 'opus', options: ['default', 'opus', 'sonnet', 'haiku', 'fable'] },
  { key: 'permissionMode', value: 'default', options: ['default', 'plan', 'acceptEdits', 'auto'] },
  { key: 'outputStyle', value: 'default', options: ['default', 'Concise', 'Explanatory', 'Learning'] },
]

const SPENDING = {
  startedAt: START - 48 * MINUTE,
  before: 0,
  agents: [
    { id: 'a1', name: 'Review the cart', model: 'claude-opus-5-5', usd: 0.71 },
    { id: 'a2', name: 'Find the tests', model: 'claude-haiku-5-5', usd: 0.37 },
  ],
  rebuilds: [{ id: 'a1', count: 2, tokens: 236_000 }],
}

type Hook = { event: string; matcher: Record<string, unknown>; run: (...args: unknown[]) => unknown }

/** What JSX in the plugin compiles to; Claude Code gives its own. */
Object.assign(globalThis, {
  h: (type: string, props: Node['props'] | null, ...children: unknown[]): Node => ({ type, props: props ?? {}, children }),
})

/** Lets what was started and not waited for come to its end. */
const settle = async () => {
  for (let i = 0; i < 20; i += 1) await new Promise(done => setImmediate(done))
}
const told = (ms: number) => {
  const at = new Date(ms)
  return `${at.toLocaleString('en-US', { month: 'short' })} ${at.getDate()}, ${at.getHours()}:${String(at.getMinutes()).padStart(2, '0')}`
}

/** The input of the last days, today first. */
const SPENT = [310_000, 240_000, 405_000, 180_000, 520_000, 90_000, 260_000, 330_000, 150_000, 280_000]

/** What `$.session.usage({ breakdown })` adds to the context, when a picture needs it. */
export type Breakdown = Readonly<Record<string, unknown>>

export async function openHost(surface: RenderSurface, first: Figures, settings: Partial<Settings> = {}, breakdown: Breakdown = {}) {
  let figures = first
  let now = START
  const hooks: Hook[] = []
  const ticks: (() => void)[] = []
  const day = (back: number) => `2026-01-${String(12 - back).padStart(2, '0')}`
  /** A day of work by the hour: a morning, an afternoon and a longer evening, a little other each day. */
  const hoursOf = (usd: number, back: number) => {
    const shape = [0, 0, 0, 0, 0, 0, 0, 1, 3, 6, 8, 7, 3, 2, 5, 7, 6, 3, 2, 4, 9, 11, 8, 3].map((part, hour) => part * (1 + ((hour + back * 5) % 4) / 5))
    const whole = shape.reduce((sum, part) => sum + part, 0)
    return shape.map(part => (usd * part) / whole)
  }
  const store = new Map<string, unknown>([
    ['settings', settings],
    ['hours-1', Object.fromEntries(SPENT.map((input, back) => [day(back), hoursOf(input / 43_000, back)]))],
    ['tokens-1', {
      '2025-11': { input: 4_100_000, output: 1_000_000, cache: 92_000_000, saved: 0, usd: 96.4 },
      '2025-12': { input: 6_300_000, output: 1_500_000, cache: 141_000_000, saved: 212_000, usd: 147 },
      ...Object.fromEntries(SPENT.map((input, back) => [day(back), { input, output: input / 4, cache: input * 22, saved: input / 20, usd: input / 43_000, mainUsd: (input / 43_000) * (0.36 + back / 50), agentsUsd: (input / 43_000) * (0.64 - back / 50) }])),
    }],
  ])
  const config = CONFIG.map(row => ({ label: '', kind: 'choice', isLocked: false, ...row }))
  const panes = new Set<string>()
  const contextOf = (tokens: number) => ({ tokens, window: WINDOW, percent: Math.round((tokens / WINDOW) * 100) })

  const $ = {
    held: new Map<string, unknown>([['statsSession', { input: 42_000, output: 11_000, cache: 960_000, saved: 6_400, usd: 1.87, mainUsd: 0.79, agentsUsd: 1.08 }], ['statsSpending', SPENDING]]),
    clock: { now: async () => now, every: (_: number, run: () => void) => void ticks.push(run) },
    env: { get: async () => undefined },
    store: { get: async (key: string) => store.get(key), set: async (key: string, value: unknown) => void store.set(key, value) },
    command: { register: async () => undefined, run: async () => ({}) },
    config: {
      list: async () => config.map(row => ({ ...row })),
      set: async ({ key, value }: { key: string; value: string | boolean }) => {
        Object.assign(config.find(row => row.key === key) ?? {}, { value })
        return { value }
      },
    },
    settings: { read: async () => ({}) },
    agent: {
      list: async () => figures.agents.map(({ name, tokens }) => ({ id: name, description: name, status: 'running', contextWindowSize: WINDOW, tokenCount: tokens })),
    },
    session: {
      model: async () => 'claude-opus-5-5',
      surfaces: async () => [surface],
      usage: async () => ({
        startedAt: START - 48 * MINUTE,
        context: { ...contextOf(figures.tokens), breakdown: { autoCompactThreshold: COMPACT_AT, ...breakdown } },
        rateLimits: [],
        cost: { usd: 1.87 },
      }),
    },
    process: {
      run: async (argv: readonly string[]) => ({
        exitCode: 0,
        stderr: '',
        stdout: argv.includes('/usage')
          ? [
              `Current session: ${figures.session}% used · resets ${told(RESETS.session)} (Local)`,
              `Current week (all models): ${figures.week}% used · resets ${told(RESETS.week)} (Local)`,
              `Current week (Fable): ${figures.fable}% used · resets ${told(RESETS.week)} (Local)`,
            ].join('\n')
          : JSON.stringify({ subscriptionType: 'max' }),
      }),
    },
    ui: {
      resolve: () => ELEMENTS,
      toast: () => undefined,
      panes: async () => [...panes].map(id => ({ id, isShown: true, isPlaced: true })),
      open: async ({ id }: { id: string }) => {
        panes.add(id)
        return { isPlaced: true }
      },
      close: async ({ id }: { id: string }) => void panes.delete(id),
    },
  }
  const on = (event: string, ...rest: unknown[]) => {
    const run = rest.pop() as Hook['run']
    hooks.push({ event, matcher: (rest[0] ?? {}) as Hook['matcher'], run })
    return { catch: () => undefined }
  }
  register(on as never, {} as never)
  const start = hooks.find(({ event }) => event === 'session.start')
  await start?.run($, { surface }, async () => ({}))
  await settle()

  return {
    panes,
    /** Goes on to new figures, `later` after the first. */
    async show(next: Figures, later: number) {
      const isNew = JSON.stringify(next) !== JSON.stringify(figures) || START + later !== now
      figures = next
      now = START + later
      if (!isNew) return
      // Asked anew each time, as these pictures go faster than life.
      store.set('usage-account-asked', 0)
      for (const tick of ticks) tick()
      await settle()
      for (const tick of ticks) tick()
      await settle()
    },
    async draw(component: 'StatusLine' | 'AbovePrompt' | 'AbovePromptList' | 'Pane', props: Record<string, unknown>, requestId?: string): Promise<unknown> {
      const e = { surface, component, requestId, props: { view: {}, ...props } }
      const hook = hooks.find(({ event, matcher }) =>
        event === 'ui.render' && Object.entries(matcher).every(([name, value]) => e[name as keyof typeof e] === value))
      return hook?.run($, e, async (last: typeof e) => last.props)
    },
    /** `/helper <args>` as the person types it. */
    async command(args: string) {
      const e = { command: 'helper', args, surface }
      const hook = hooks.find(({ event, matcher }) => event === 'command.run' && Object.entries(matcher).every(([name, value]) => e[name as keyof typeof e] === value))
      await hook?.run($, e, async () => ({}))
      await settle()
    },
    async press(tree: unknown, key: string) {
      const found = find(tree, key)
      if (found === undefined) throw new Error(`Nothing to press: ${key}`)
      const run = (found.props['onPress'] ?? found.props['onLinkPress']) as () => Promise<void>
      await run()
      await settle()
    },
  }
}
export type Host = Awaited<ReturnType<typeof openHost>>

function find(node: unknown, key: string): Node | undefined {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = find(child, key)
      if (found) return found
    }
    return undefined
  }
  if (typeof node !== 'object' || node === null) return undefined
  const { props, children } = node as Node
  return props['key'] === key ? (node as Node) : find(children, key)
}
