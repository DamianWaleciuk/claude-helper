import type { EngineInterface, On } from 'claude-code'

import { refreshAccount } from './application/refresh-account'
import { recordMeasurement } from './application/record-measurement'
import { refreshUsage } from './application/refresh-usage'
import { TICK_MS } from './constants'
import { enginePorts } from './infrastructure/engine-ports'
import { toContext, toWindows } from './infrastructure/mappers'
import { registerUsageViews } from './presentation/views'

export async function startUsage($: EngineInterface): Promise<void> {
  const ports = enginePorts($)
  // A failed refresh is dropped, the first one too: the next tick tries again.
  const refresh = () => refreshUsage(ports).catch(() => undefined)
  // Not waited for: Claude Code takes seconds to answer.
  const ask = () =>
    void refreshAccount(ports).then(isNew => (isNew ? refresh() : undefined)).catch(() => undefined)
  $.clock.every(TICK_MS, () => {
    void refresh()
    ask()
  })
  await refresh()
  ask()
}

/** The context, and the session and weekly limits with their resets. */
export const registerUsage = (on: On): void => {
  on('session.measure', async ($, e, next) => {
    const windows = e.changed.includes('rateLimits') ? toWindows(e.rateLimits) : null
    await recordMeasurement(enginePorts($), toContext(e.context), windows)

    return next(e)
  }).catch(($, e, next) => next(e))

  registerUsageViews(on)
}
