import type { Register } from 'claude-code'

import { registerAlerts, startAlerts } from '../src/features/alerts'
import { registerCompaction } from '../src/features/compaction'
import { registerContext } from '../src/features/context'
import { contextTurned } from '../src/features/context/api'
import { handoffTurned, startHandoff } from '../src/features/handoff/api'
import { registerNavigation, startNavigation } from '../src/features/navigation'
import { registerOutput } from '../src/features/output'
import { registerSettings, startSettings } from '../src/features/settings'
import { registerStats, startStats } from '../src/features/stats'
import { turnCounted } from '../src/features/stats/api'
import { registerUsage, startUsage } from '../src/features/usage'

// Composition root. A plugin may hook `session.start` once, so the features'
// starts are called from here; the settings go first, as the others read them.
export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    await startSettings($)
    await startUsage($)
    await startStats($)
    await startNavigation($)
    await startAlerts($)
    await startHandoff($)

    return started
  })

  // `turn.complete` has no matcher either: each feature's part is here, and none fails the turn.
  on('turn.complete', async ($, e, next) => {
    const done = await next(e)
    await turnCounted($, e).catch(() => undefined)
    await contextTurned($, e).catch(() => undefined)
    await handoffTurned($, e).catch(() => undefined)

    return done
  })

  registerSettings(on)
  registerUsage(on)
  registerStats(on)
  registerContext(on)
  registerNavigation(on)
  registerOutput(on)
  registerCompaction(on)
  registerAlerts(on)
}
