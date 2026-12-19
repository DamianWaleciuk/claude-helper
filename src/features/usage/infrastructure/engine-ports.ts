import type { EngineInterface } from 'claude-code'

import type { UsagePorts } from '../application/ports'
import type { Account } from '../domain/account'
import type { Limits } from '../domain/usage'
import { askClaude } from './ask-claude'
import { toAgent, toContext, toWindows } from './mappers'
import { changeLimits, readUsage, writeAccount, writeAgents, writeContext, writeElapsed, writeNow } from './state'

// Change the suffix when the shape of the value changes.
const STORE_KEY = 'usage-limits-1'
const ACCOUNT_KEY = 'usage-account-1'
const ASKED_KEY = 'usage-account-asked'

// A declaration, not an arrow: the engine follows `$` across files only into one.
export function enginePorts($: EngineInterface): UsagePorts {
  return {
    now: () => $.clock.now(),
    measure: async () => {
      const usage = await $.session.usage()
      const windows = toWindows(usage.rateLimits)
      return {
        startedAt: usage.startedAt,
        context: toContext(usage.context),
        limits: windows.length > 0 ? { takenAt: 0, windows } : null,
      }
    },
    compactAt: async () => {
      // `summary` is counted on this machine: no request, no tokens.
      const { context } = await $.session.usage({ breakdown: 'summary' })
      return context.breakdown?.autoCompactThreshold ?? null
    },
    agents: async () => (await $.agent.list()).map(toAgent),
    account: {
      ask: now => askClaude($, now),
      askedAt: async () => ((await $.store.get(ASKED_KEY)) as number | undefined) ?? 0,
      setAskedAt: async now => {
        await $.store.set(ASKED_KEY, now)
      },
      load: async () => ((await $.store.get(ACCOUNT_KEY)) as Account | undefined) ?? null,
      save: async account => {
        await $.store.set(ACCOUNT_KEY, account)
      },
    },
    shared: {
      load: async () => ((await $.store.get(STORE_KEY)) as Limits | undefined) ?? null,
      save: async limits => {
        await $.store.set(STORE_KEY, limits)
      },
    },
    view: {
      context: async () => (await readUsage($)).context,
      setAccount: account => writeAccount($, account),
      setNow: now => writeNow($, now),
      setElapsed: elapsed => writeElapsed($, elapsed),
      setContext: context => writeContext($, context),
      setAgents: agents => writeAgents($, agents),
      updateLimits: change => changeLimits($, change),
    },
  }
}
