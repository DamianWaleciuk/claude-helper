import { atom, read, update } from 'claude-code'
import type { AgentInfo, EngineInterface, ModelUsage } from 'claude-code'

import { projectOf } from '../../../shared/project'
import type { StatsPorts } from '../application/record-tokens'
import { HOURS_KEY, PROJECTS_KEY } from '../constants'
import { addRebuild, begin, NO_SPENDING, noteAgents, partCost } from '../domain/spending'
import type { SpentAgent, Spending } from '../domain/spending'
import { parseProjects } from '../domain/projects'
import type { Projects } from '../domain/projects'
import { parseHours } from '../domain/rhythm'
import type { Hours } from '../domain/rhythm'
import { add, costSince, NO_TOKENS, parseDays } from '../domain/tokens'
import type { Days, Tokens } from '../domain/tokens'

const STORE_KEY = 'tokens-1'
/** Sessions may end their turns together; each try is lost to one of them at most. */
const TRIES = 20

const sessionAtom = atom({ plugin: 'session-helper', key: 'statsSession' } as const, NO_TOKENS, { shape: 'tokens-5' })

const countedAtom = atom({ plugin: 'session-helper', key: 'statsCounted' } as const, 0 as number)

const spendingAtom = atom({ plugin: 'session-helper', key: 'statsSpending' } as const, NO_SPENDING, { shape: 'spending-1' })

const toSpent = (agent: AgentInfo): SpentAgent => ({
  id: agent.id,
  name: agent.name ?? agent.description,
  model: agent.model ?? null,
  usd: agent.cost?.usd ?? 0,
})

/** Cost from before the plugin began, as in a resumed session, is of another day, or is counted already. */
export async function startCost($: EngineInterface): Promise<void> {
  const { cost, startedAt } = await $.session.usage()
  await update($, countedAtom, () => cost?.usd ?? 0)
  const agents = (await $.agent.list()).map(toSpent)
  await update($, spendingAtom, held => begin(held, startedAt, cost?.usd ?? 0, agents))
}

/** The cost since it was last asked for. Turns may end together, so each takes its part in one step. */
export async function takeCost($: EngineInterface): Promise<Pick<Tokens, 'usd' | 'mainUsd' | 'agentsUsd'>> {
  const { cost, startedAt } = await $.session.usage()
  if (!cost) return { usd: 0, mainUsd: 0, agentsUsd: 0 }
  const agents = (await $.agent.list()).map(toSpent)
  let since = 0
  await update($, countedAtom, counted => {
    since = costSince(counted, cost.usd)
    return cost.usd
  })
  let parted = { mainUsd: since, agentsUsd: 0 }
  await update($, spendingAtom, held => {
    const next = noteAgents(held, startedAt, agents)
    parted = partCost(since, held, next)
    return next
  })
  return { usd: since, ...parted }
}

/** Who spent what, with the agents that still work as they are now. */
export async function readSpending($: EngineInterface): Promise<{ spending: Spending; usd: number | null }> {
  const held = await read($, spendingAtom)
  const { cost, startedAt } = await $.session.usage()
  return { spending: noteAgents(held, startedAt, (await $.agent.list()).map(toSpent)), usd: cost?.usd ?? null }
}

export async function recordRebuild($: EngineInterface, id: string, tokens: number): Promise<void> {
  await update($, spendingAtom, held => addRebuild(held, id, tokens))
}

/** What the cache served is apart: it costs a tenth and would drown the rest. */
export const toTokens = (usage: ModelUsage): Pick<Tokens, 'input' | 'output' | 'cache'> => ({
  input: usage.input_tokens + usage.cache_creation_input_tokens,
  output: usage.output_tokens,
  cache: usage.cache_read_input_tokens,
})

export async function readTokens($: EngineInterface): Promise<{ session: Tokens; days: Days }> {
  return { session: await read($, sessionAtom), days: parseDays(await $.store.get(STORE_KEY)) }
}

/** Changes what the store holds under a key, trying again where another session changed it first. */
async function changeStored<T>($: EngineInterface, key: string, parse: (saved: unknown) => T, change: (held: T) => T): Promise<void> {
  for (let i = 0; i < TRIES; i += 1) {
    const { value, version } = await $.store.get(key, { isVersioned: true })
    const { isSet } = await $.store.set(key, change(parse(value)), { ifVersion: version })
    if (isSet) return
  }
}

export async function readProjects($: EngineInterface): Promise<Projects> {
  return parseProjects(await $.store.get(PROJECTS_KEY))
}

export async function readHours($: EngineInterface): Promise<Hours> {
  return parseHours(await $.store.get(HOURS_KEY))
}

export function statsPorts($: EngineInterface): StatsPorts {
  return {
    now: () => $.clock.now(),
    project: () => projectOf($),
    addToSession: async tokens => {
      await update($, sessionAtom, held => add(held, tokens))
    },
    changeDays: change => changeStored($, STORE_KEY, parseDays, change),
    changeHours: change => changeStored($, HOURS_KEY, parseHours, change),
    changeProjects: change => changeStored($, PROJECTS_KEY, parseProjects, change),
  }
}
