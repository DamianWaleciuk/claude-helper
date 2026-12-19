import { atom, read, update } from 'claude-code'
import type { EngineInterface, ModelUsage } from 'claude-code'

import type { StatsPorts } from '../application/record-turn'
import { add, NO_TOKENS, parseDays } from '../domain/tokens'
import type { Days, Tokens } from '../domain/tokens'

const STORE_KEY = 'tokens-1'
/** Sessions may end their turns together; each try is lost to one of them at most. */
const TRIES = 20

const sessionAtom = atom({ plugin: 'session-helper', key: 'statsSession' } as const, NO_TOKENS, { shape: 'tokens-1' })

/** What the cache served is apart: it costs a tenth and would drown the rest. */
export const toTokens = (usage: ModelUsage): Tokens => ({
  input: usage.input_tokens + usage.cache_creation_input_tokens,
  output: usage.output_tokens,
  cache: usage.cache_read_input_tokens,
})

export async function readTokens($: EngineInterface): Promise<{ session: Tokens; days: Days }> {
  return { session: await read($, sessionAtom), days: parseDays(await $.store.get(STORE_KEY)) }
}

export function statsPorts($: EngineInterface): StatsPorts {
  return {
    now: () => $.clock.now(),
    addToSession: async tokens => {
      await update($, sessionAtom, held => add(held, tokens))
    },
    changeDays: async change => {
      for (let i = 0; i < TRIES; i += 1) {
        const { value, version } = await $.store.get(STORE_KEY, { isVersioned: true })
        const { isSet } = await $.store.set(STORE_KEY, change(parseDays(value)), { ifVersion: version })
        if (isSet) return
      }
    },
  }
}
