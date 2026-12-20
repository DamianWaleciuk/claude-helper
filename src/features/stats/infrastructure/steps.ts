import type { EngineInterface, TurnUsage } from 'claude-code'

import { CONVERSATION, isRebuild, stepOf } from '../domain/spending'
import type { Step } from '../domain/spending'
import { recordTokens } from '../application/record-tokens'
import { recordRebuild, statsPorts } from './engine'

/** The last request of each loop. Lost with a reload, which at most misses one rebuild. */
const last = new Map<string, Step>()

/** Notes a request sent at `at`, and whether it paid for a cache that had expired. */
export async function noteStep($: EngineInterface, agentId: string | undefined, at: number, usage: TurnUsage): Promise<void> {
  const id = agentId ?? CONVERSATION
  const tokens = {
    written: usage.cache_creation_input_tokens,
    read: usage.cache_read_input_tokens,
    writtenForHour: usage.ephemeral_1h_input_tokens ?? 0,
    writtenForMinutes: usage.ephemeral_5m_input_tokens ?? 0,
  }
  const before = last.get(id)
  last.set(id, stepOf(before, at, tokens))
  if (before === undefined || !isRebuild(before, at, tokens)) return
  // After `/clear` there was nothing to write anew.
  if ((await $.session.usage()).startedAt > before.at) return
  await recordRebuild($, id, tokens.written)
  await recordTokens(statsPorts($), { rebuilt: tokens.written })
}
