import type { Register } from 'claude-code'

import { registerNavigation, startNavigation } from '../src/features/navigation'
import { registerOutput } from '../src/features/output'
import { registerSettings, startSettings } from '../src/features/settings'
import { registerStats, startStats } from '../src/features/stats'
import { registerUsage, startUsage } from '../src/features/usage'

// Composition root. A plugin may hook `session.start` once, so the features'
// starts are called from here; the settings go first, as the others read them.
export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    await startSettings($)
    await startUsage($)
    await startStats($)
    await startNavigation($, e.surface)

    return started
  })

  registerSettings(on)
  registerUsage(on)
  registerStats(on)
  registerNavigation(on)
  registerOutput(on)
}
