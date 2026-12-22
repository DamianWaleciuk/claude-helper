/**
 * Measures the starting figures of the helpers on this machine alone: npm run measure. It reads the owner's own conversations
 * under `~/.claude/projects/` and the plugin's store, sends nothing, and prints counts and names of tools, never a word of a
 * conversation. Four tables: the done alert, the heavy tool, the advice of the week, the compaction window.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

import { adviceOf } from '../src/features/stats/domain/advice'
import type { Advice } from '../src/features/stats/domain/advice'
import type { Projects } from '../src/features/stats/domain/projects'
import type { Days } from '../src/features/stats/domain/tokens'

const DAY = 86_400_000
const DAYS = 30
const MINUTES = [1, 5, 15] as const
const SHARES = [0.3, 0.4, 0.5, 0.6] as const
/** Conversations with fewer characters of tool results are too small for the advice. */
const BIG = 50_000
const CONFIG = process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude')
const SINCE = Date.now() - DAYS * DAY
/** Auto-compact at these sizes of the context is played again on the conversations. */
const WINDOWS = [150_000, 200_000, 250_000, 300_000, 400_000] as const
/** What a token costs beside one of input: read from the cache, written to it for an hour, and of output. */
const PRICE = { read: 0.1, written: 2, output: 5 } as const
/** A summary with its thinking, in tokens of output. */
const SUMMARY = 4_000
/** A context under this was compacted by hand, or in a test. */
const COMPACTED_FROM = 150_000

type Block = { type?: string; text?: string; name?: string; id?: string; tool_use_id?: string; content?: unknown; input?: unknown; thinking?: string }
type Entry = {
  type?: string
  timestamp?: string
  entrypoint?: string
  isMeta?: boolean
  isSidechain?: boolean
  isCompactSummary?: boolean
  subtype?: string
  compactMetadata?: { preTokens?: number }
  message?: { id?: string; content?: string | Block[]; usage?: Usage }
}
type Usage = { input_tokens?: number; output_tokens?: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number }

const NOT_A_PERSON = ['<local-command-stdout', '<local-command-stderr', '<task-notification', '<system-reminder', '[Request interrupted']

/** The conversations of the person's own sessions: no agents, and no `claude -p`, which includes the plugin's own children. */
function conversations(): string[] {
  const root = join(CONFIG, 'projects')
  if (!existsSync(root)) return []
  const found: string[] = []
  for (const project of readdirSync(root)) {
    const folder = join(root, project)
    if (!statSync(folder).isDirectory()) continue
    for (const name of readdirSync(folder)) {
      const file = join(folder, name)
      if (name.endsWith('.jsonl') && statSync(file).mtimeMs >= SINCE) found.push(file)
    }
  }
  return found
}

function entriesOf(file: string): Entry[] {
  const entries: Entry[] = []
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (line === '') continue
    try {
      const parsed: unknown = JSON.parse(line)
      if (typeof parsed === 'object' && parsed !== null) entries.push(parsed as Entry)
    } catch {
      // A half-written last line.
    }
  }
  return entries
}

const blocksOf = (entry: Entry): Block[] => {
  const content = entry.message?.content
  if (typeof content === 'string') return [{ type: 'text', text: content }]
  return Array.isArray(content) ? content.filter((block): block is Block => typeof block === 'object' && block !== null) : []
}

const sizeOf = (value: unknown): number => {
  if (typeof value === 'string') return value.length
  if (Array.isArray(value)) return value.reduce<number>((sum, one) => sum + sizeOf(one), 0)
  if (value !== null && typeof value === 'object') {
    const block = value as Block
    return (block.text?.length ?? 0) + (block.thinking?.length ?? 0) + (block.input === undefined ? 0 : JSON.stringify(block.input).length) + (block.content === undefined ? 0 : sizeOf(block.content))
  }
  return 0
}

const isPerson = (entry: Entry): boolean => {
  if (entry.type !== 'user' || entry.isMeta || entry.isSidechain || entry.isCompactSummary) return false
  const blocks = blocksOf(entry)
  if (blocks.some(block => block.type === 'tool_result')) return false
  const text = blocks.map(block => block.text ?? '').join('')
  return text !== '' && !NOT_A_PERSON.some(start => text.trimStart().startsWith(start))
}

const localDay = (ms: number): string => new Date(ms).toLocaleDateString('sv')
const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = sorted.length >> 1
  return sorted.length === 0 ? 0 : sorted.length % 2 === 1 ? sorted[middle] ?? 0 : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2
}

type Own = { file: string; entries: Entry[] }
const own: Own[] = []
for (const file of conversations()) {
  const entries = entriesOf(file)
  if (entries.some(entry => entry.entrypoint === 'sdk-cli')) continue
  own.push({ file, entries })
}
console.log(`Conversations of the last ${DAYS} days: ${own.length} (agents and \`claude -p\` left out)\n`)

// 1. The done alert: turns a day lasting at least 1, 5, 15 minutes.
const lasted: number[] = []
const turnDays: string[] = []
for (const { entries } of own) {
  let start: number | null = null
  let last = 0
  const close = (): void => {
    if (start !== null && last > start && start >= SINCE) {
      lasted.push(last - start)
      turnDays.push(localDay(start))
    }
  }
  for (const entry of entries) {
    const at = entry.timestamp === undefined ? NaN : Date.parse(entry.timestamp)
    if (Number.isNaN(at)) continue
    if (isPerson(entry)) {
      close()
      start = at
      last = at
    } else if (entry.type === 'assistant' && start !== null) last = at
  }
  close()
}
const allDays = Array.from({ length: DAYS }, (_, i) => localDay(Date.now() - i * DAY))
console.log('1. Done alert: turns a day lasting at least N minutes')
console.log('   N | turns | median a day (30 days) | median (days with any) | busiest day')
for (const minutes of MINUTES) {
  const perDay = new Map<string, number>()
  lasted.forEach((ms, i) => {
    if (ms >= minutes * 60_000) perDay.set(turnDays[i] ?? '', (perDay.get(turnDays[i] ?? '') ?? 0) + 1)
  })
  const counts = allDays.map(day => perDay.get(day) ?? 0)
  const busy = counts.filter(n => n > 0)
  console.log(`  ${String(minutes).padStart(2)} | ${String(counts.reduce((a, b) => a + b, 0)).padStart(5)} | ${median(counts).toFixed(1).padStart(6)} | ${median(busy).toFixed(1).padStart(6)} | ${Math.max(0, ...counts)}`)
}

// 2. The heavy tool: one tool's share of a big conversation.
type Share = { tool: string; ofConversation: number; ofResults: number }
const heavy: Share[] = []
for (const { entries } of own) {
  const names = new Map<string, string>()
  const byTool = new Map<string, number>()
  let results = 0
  let whole = 0
  for (const entry of entries) {
    if (entry.type !== 'user' && entry.type !== 'assistant') continue
    for (const block of blocksOf(entry)) {
      const size = sizeOf(block)
      whole += size
      if (block.type === 'tool_use' && block.id !== undefined) names.set(block.id, block.name ?? '?')
      if (block.type === 'tool_result') {
        const name = names.get(block.tool_use_id ?? '') ?? '?'
        const chars = sizeOf(block.content)
        results += chars
        byTool.set(name, (byTool.get(name) ?? 0) + chars)
      }
    }
  }
  if (results <= BIG) continue
  const [tool, chars] = [...byTool.entries()].sort((a, b) => b[1] - a[1])[0] ?? ['?', 0]
  heavy.push({ tool, ofConversation: chars / whole, ofResults: chars / results })
}
const mcp = (tool: string): string => (tool.startsWith('mcp__') ? 'mcp' : tool)
console.log(`\n2. Heavy tool: ${heavy.length} conversations with over ${BIG} characters of tool results`)
console.log('   one tool over | of the conversation (picture.ts) | of the tool results')
for (const share of SHARES) {
  const a = heavy.filter(one => one.ofConversation > share)
  const b = heavy.filter(one => one.ofResults > share)
  const pct = (n: number): string => (heavy.length === 0 ? '-' : `${Math.round((n / heavy.length) * 100)}%`)
  const names = (list: Share[]): string => {
    const counts = new Map<string, number>()
    for (const one of list) counts.set(mcp(one.tool), (counts.get(mcp(one.tool)) ?? 0) + 1)
    return [...counts.entries()].sort((x, y) => y[1] - x[1]).map(([tool, n]) => `${tool} ${n}`).join(', ') || '-'
  }
  console.log(`  ${String(Math.round(share * 100)).padStart(3)}% | ${String(a.length).padStart(4)} (${pct(a.length)}): ${names(a)} | ${String(b.length).padStart(4)} (${pct(b.length)}): ${names(b)}`)
}

// 3. The advice of the week, by what the plugin keeps.
const storeFolder = join(CONFIG, 'plugins', 'store')
if (!existsSync(storeFolder)) console.log('no store of the plugin found')
const storeFile = existsSync(storeFolder) ? readdirSync(storeFolder).find(name => /^session-helper_.*\.json$/.test(name)) : undefined
let store: Record<string, unknown> = {}
if (storeFile !== undefined) {
  try {
    store = JSON.parse(readFileSync(join(storeFolder, storeFile), 'utf8')) as Record<string, unknown>
  } catch {
    console.log('store unreadable')
  }
}
const days = (store['tokens-1'] ?? {}) as Days
const projects = (store['projects-1'] ?? {}) as Projects
const isTrimming = ((store['settings'] ?? {}) as { isTrimming?: boolean }).isTrimming !== false
const kept = Object.keys(days).filter(key => key.length > '2026-01'.length).sort()
console.log('\n3. Advice: the rule of `adviceOf` that holds, for each week the store has days for')
const weeks: { end: string; advice: Advice | null }[] = []
const newest = kept.at(-1)
if (newest !== undefined) {
  for (let end = Date.parse(`${newest}T00:00:00Z`); end >= Date.parse(`${kept[0]}T00:00:00Z`); end -= 7 * DAY) {
    const today = new Date(end).toISOString().slice(0, 10)
    weeks.push({ end: today, advice: adviceOf(days, projects, today, isTrimming) })
  }
}
const counted = weeks.filter(week => week.advice !== null)
console.log(`   days kept apart: ${kept.length}; weeks looked at: ${weeks.length}; weeks with an advice: ${counted.length}`)
if (counted.length === 0) console.log('   fewer than two weeks of days: nothing counted yet')
for (const week of weeks) console.log(`   week to ${week.end}: ${week.advice?.kind ?? 'none'}`)
const byKind = new Map<string, number>()
for (const { advice } of counted) if (advice) byKind.set(advice.kind, (byKind.get(advice.kind) ?? 0) + 1)
for (const [kind, n] of byKind) console.log(`   ${kind}: ${n} of ${weeks.length}`)

// 4. The compaction window: what the same conversations would have cost with an earlier auto-compact.
type Request = { read: number; written: number; input: number; output: number; context: number; isCompacted: boolean }
const requested: Request[][] = []
const compacted: { before: number; after: number }[] = []
for (const { entries } of own) {
  const seen = new Set<string>()
  const requests: Request[] = []
  let before: number | null = null
  for (const entry of entries) {
    if (entry.subtype === 'compact_boundary') before = entry.compactMetadata?.preTokens ?? 0
    const usage = entry.message?.usage
    const id = entry.message?.id
    const at = entry.timestamp === undefined ? NaN : Date.parse(entry.timestamp)
    // One answer is written in several entries, each with the same count.
    if (entry.type !== 'assistant' || entry.isSidechain || usage === undefined || id === undefined || seen.has(id) || !(at >= SINCE)) continue
    seen.add(id)
    const [read, written, input] = [usage.cache_read_input_tokens ?? 0, usage.cache_creation_input_tokens ?? 0, usage.input_tokens ?? 0]
    const context = read + written + input
    if (before !== null && before >= COMPACTED_FROM) compacted.push({ before, after: context })
    requests.push({ read, written, input, output: usage.output_tokens ?? 0, context, isCompacted: before !== null })
    before = null
  }
  if (requests.length > 0) requested.push(requests)
}
const mean = (values: number[]): number => values.reduce((a, b) => a + b, 0) / Math.max(1, values.length)
// A context grows faster right after a compaction, as files are read again.
const [grewAfter, grewUsually]: [number[], number[]] = [[], []]
for (const requests of requested)
  for (let i = 0; i + 10 < requests.length; i += 1) {
    if (requests.slice(i + 1, i + 11).some(one => one.isCompacted)) continue
    ;(requests[i]?.isCompacted ? grewAfter : grewUsually).push((requests[i + 10]?.context ?? 0) - (requests[i]?.context ?? 0))
  }
const costOf = (one: Pick<Request, 'read' | 'written' | 'input' | 'output'>): number =>
  one.read * PRICE.read + one.written * PRICE.written + one.input + one.output * PRICE.output
const actual = requested.flat().reduce((sum, one) => sum + costOf(one), 0)
const reads = requested.flat().reduce((sum, one) => sum + one.read, 0)
const overHalf = requested.flat().filter(one => one.context >= 200_000).reduce((sum, one) => sum + one.read, 0)
const afterwards = Math.round(mean(compacted.map(one => one.after)))
const readAgain = Math.max(0, Math.round(mean(grewAfter) - mean(grewUsually)))
const share = (part: number, whole: number): string => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '-')
console.log(`\n4. Compaction window: ${requested.length} conversations, ${requested.flat().length} requests`)
console.log(`   read from the cache: ${share(reads * PRICE.read, actual)} of the cost, ${share(overHalf, reads)} of it at a context of 200k or more`)
console.log(`   compactions of a context over ${COMPACTED_FROM / 1000}k: ${compacted.length}, at a median of ${Math.round(median(compacted.map(one => one.before)) / 1000)}k; the context after one: ${Math.round(afterwards / 1000)}k, and ${Math.round(readAgain / 1000)}k more read again`)
if (compacted.length === 0) console.log('   no compaction to learn the context after one from: nothing played')
else {
  console.log('   auto-compact at | cost | compactions')
  console.log(`   as it was | 100% | ${requested.flat().filter(one => one.isCompacted).length}`)
  for (const window of WINDOWS) {
    let [total, compactions] = [0, 0]
    for (const requests of requested) {
      let [played, last, isFresh, isPlayed] = [0, 0, false, false]
      for (const one of requests) {
        const grew = one.context - last
        last = one.context
        // A compaction that did happen is one in the play only where none was played before it.
        if (one.isCompacted && !isPlayed) compactions += 1
        played = grew >= 0 && !one.isCompacted ? played + grew : Math.min(played + Math.max(0, grew), one.context)
        const less = one.context - played
        let read = Math.max(0, one.read - less)
        let written = Math.max(0, one.written - Math.max(0, less - one.read))
        // What a compaction leaves is written to the cache anew.
        if (isFresh) [read, written, isFresh] = [0, written + read, false]
        total += costOf({ read, written, input: one.input, output: one.output })
        if (played > window) {
          total += played * PRICE.read + SUMMARY * PRICE.output
          ;[played, isFresh, isPlayed] = [afterwards + readAgain, true, true]
          compactions += 1
        }
      }
    }
    console.log(`   ${String(window / 1000).padStart(4)}k | ${share(total, actual).padStart(4)} of what it was | ${compactions}`)
  }
}
