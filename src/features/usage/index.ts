import type { On } from 'claude-code'

import { recordMeasurement } from './application/record-measurement'
import { refreshUsage } from './application/refresh-usage'
import { enginePorts } from './infrastructure/engine-ports'
import { toContext, toWindows } from './infrastructure/mappers'
import { registerUsageViews } from './presentation/views'

const TICK_MS = 30_000

/** Session and weekly limits with their resets, and the context's fill. */
export const registerUsage = (on: On): void => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    const ports = enginePorts($)
    // A failed tick is dropped: the next one tries again.
    $.clock.every(TICK_MS, () => void refreshUsage(ports).catch(() => undefined))
    await refreshUsage(ports)

    return started
  })

  on('session.measure', async ($, e, next) => {
    const windows = e.changed.includes('rateLimits') ? toWindows(e.rateLimits) : null
    await recordMeasurement(enginePorts($), toContext(e.context), windows)

    return next(e)
  })

  registerUsageViews(on)
}
