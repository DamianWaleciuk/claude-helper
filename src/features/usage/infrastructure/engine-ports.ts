import type { EngineInterface } from 'claude-code'

import type { UsagePorts } from '../application/ports'
import type { Limits } from '../domain/usage'
import { toContext, toWindows } from './mappers'
import { changeLimits, writeContext, writeNow } from './state'

// Change the suffix when the shape of Limits changes.
const STORE_KEY = 'usage-limits-1'

// A declaration, not an arrow: the engine follows `$` across files only into one.
export function enginePorts($: EngineInterface): UsagePorts {
  return {
    now: () => $.clock.now(),
    measure: async () => {
      const usage = await $.session.usage()
      const windows = toWindows(usage.rateLimits)
      return {
        context: toContext(usage.context),
        limits: windows.length > 0 ? { takenAt: 0, windows } : null,
      }
    },
    shared: {
      load: async () => ((await $.store.get(STORE_KEY)) as Limits | undefined) ?? null,
      save: async limits => {
        await $.store.set(STORE_KEY, limits)
      },
    },
    view: {
      setNow: now => writeNow($, now),
      setContext: context => writeContext($, context),
      updateLimits: change => changeLimits($, change),
    },
  }
}
