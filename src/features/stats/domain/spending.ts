import type { StatsSpending } from '../../../../types'
import { HOUR, MINUTE } from '../../../shared/time'

export type Spending = StatsSpending
export type SpentAgent = Spending['agents'][number]
/** The main conversation among the loops that make requests. */
export const CONVERSATION = ''
export const NO_SPENDING: Spending = { startedAt: 0, before: 0, agents: [], rebuilds: [] }

const sumUsd = (agents: readonly SpentAgent[]): number => agents.reduce((sum, { usd }) => sum + usd, 0)

/** What the session held before is kept while it is the same one: the plugin may only have been loaded again. */
export const begin = (held: Spending, startedAt: number, usd: number, agents: readonly SpentAgent[]): Spending =>
  held.startedAt === startedAt ? held : { ...NO_SPENDING, startedAt, before: Math.max(0, usd - sumUsd(agents)) }

/** Takes over what the agents cost by now. One no longer listed stays, as it has spent what it did. */
export const noteAgents = (held: Spending, startedAt: number, agents: readonly SpentAgent[]): Spending => {
  const same = held.startedAt === startedAt ? held : { ...NO_SPENDING, startedAt }
  const all = new Map(same.agents.map(one => [one.id, one]))
  for (const one of agents) if (one.usd >= (all.get(one.id)?.usd ?? 0)) all.set(one.id, one)
  return { ...same, agents: [...all.values()] }
}

/** Parts a cost between the agents, by what they took since the last count, and the conversation. */
export const partCost = (usd: number, before: Spending, after: Spending): { mainUsd: number; agentsUsd: number } => {
  const earlier = before.startedAt === after.startedAt ? sumUsd(before.agents) : 0
  const agentsUsd = Math.min(usd, Math.max(0, sumUsd(after.agents) - earlier))
  return { mainUsd: usd - agentsUsd, agentsUsd }
}

/** `count` and `tokens` are of the caches written anew. */
export type Part = { name: string | null; model: string | null; percent: number; count: number; tokens: number }

/** Who spent what share of the session: the conversation, then the costliest agents; those past `shown` go together. */
export const partsOf = (spending: Spending, usd: number, shown: number): { conversation: Part; agents: Part[]; others: Part | null } => {
  const sorted = [...spending.agents].sort((a, b) => b.usd - a.usd)
  const main = Math.max(0, usd - spending.before - sumUsd(sorted))
  const total = main + sumUsd(sorted)
  const part = (ids: readonly string[], cost: number, name: string | null = null, model: string | null = null): Part => {
    const rebuilds = spending.rebuilds.filter(({ id }) => ids.includes(id))
    return {
      name,
      model,
      percent: total > 0 ? Math.round((cost / total) * 100) : 0,
      count: rebuilds.reduce((sum, { count }) => sum + count, 0),
      tokens: rebuilds.reduce((sum, { tokens }) => sum + tokens, 0),
    }
  }
  const rest = sorted.slice(shown)
  return {
    conversation: part([CONVERSATION], main),
    agents: sorted.slice(0, shown).map(one => part([one.id], one.usd, one.name, one.model)),
    others: rest.length === 0 ? null : part(rest.map(({ id }) => id), sumUsd(rest)),
  }
}

/** The share of the agents; null where nothing was parted yet. */
export const agentsPercent = ({ mainUsd, agentsUsd }: { mainUsd: number; agentsUsd: number }): number | null =>
  mainUsd + agentsUsd > 0 ? Math.round((agentsUsd / (mainUsd + agentsUsd)) * 100) : null

/** A request of a loop: when it was sent, and how long the cache then lives. */
export type Step = { at: number; ttl: number }
export type StepTokens = { written: number; read: number; writtenForHour: number; writtenForMinutes: number }

const SHORT_TTL = 5 * MINUTE
/** Less than this is a beginning, or the usual growth. */
const REBUILT_FROM = 20_000

/** A request that only read keeps the lifetime of the last write. */
export const stepOf = (last: Step | undefined, at: number, { writtenForHour, writtenForMinutes }: StepTokens): Step => ({
  at,
  ttl: writtenForHour > 0 ? HOUR : writtenForMinutes > 0 ? SHORT_TTL : (last?.ttl ?? SHORT_TTL),
})

/** Whether a request wrote anew what the cache held until it expired. */
export const isRebuild = (last: Step | undefined, at: number, { written, read }: StepTokens): boolean =>
  last !== undefined && at - last.at > last.ttl && written >= REBUILT_FROM && written > read

export const addRebuild = (held: Spending, id: string, tokens: number): Spending => {
  const one = held.rebuilds.find(rebuild => rebuild.id === id) ?? { id, count: 0, tokens: 0 }
  const others = held.rebuilds.filter(rebuild => rebuild.id !== id)
  return { ...held, rebuilds: [...others, { id, count: one.count + 1, tokens: one.tokens + tokens }] }
}
