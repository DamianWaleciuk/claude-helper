import type { Register } from 'claude-code'

import { registerAlerts, startAlerts } from '../src/features/alerts'
import { registerCompaction } from '../src/features/compaction'
import { registerContext } from '../src/features/context'
import { contextTurned } from '../src/features/context/api'
import { registerDashes } from '../src/features/dashes'
import { plainStream } from '../src/features/dashes/api'
import { handoffTurned, startHandoff } from '../src/features/handoff/api'
import { registerNavigation, startNavigation } from '../src/features/navigation'
import { registerOutput } from '../src/features/output'
import { registerSettings, startSettings } from '../src/features/settings'
import { registerStats, startStats } from '../src/features/stats'
import { stepCounted, turnCounted } from '../src/features/stats/api'
import { registerUsage, startUsage } from '../src/features/usage'

// Composition root. A plugin may hook `session.start` once, so the features'
// starts are called from here; the settings go first, as the others read them.
export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    // One that fails leaves the others their start, `/helper` among them.
    await startSettings($).catch(() => undefined)
    await startUsage($).catch(() => undefined)
    await startStats($).catch(() => undefined)
    await startNavigation($).catch(() => undefined)
    await startAlerts($).catch(() => undefined)
    await startHandoff($).catch(() => undefined)

    return started
  })

  // Nor has `turn.step`: the answer gets plain dashes, and its step is counted.
  on('turn.step', async function* ($, e, next) {
    const at = await $.clock.now()
    const step = yield* plainStream($, next(e))
    await stepCounted($, e.agentId, at, step.usage)

    return step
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
  registerDashes(on)
  registerAlerts(on)
}
