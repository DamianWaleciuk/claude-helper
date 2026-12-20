import type { EngineInterface, On } from 'claude-code'

import { startCost } from './infrastructure/engine'
import { noteStep } from './infrastructure/steps'
import { registerStatsView } from './presentation/view'

export async function startStats($: EngineInterface): Promise<void> {
  await startCost($).catch(() => undefined)
}

/** Tokens by day, who spent them, the pace of the limits, and what is left to auto-compact. */
export const registerStats = (on: On): void => {
  on('turn.step', async function* ($, e, next) {
    // The cache lives from the start of a request.
    const at = await $.clock.now()
    const step = yield* next(e)
    if (step.usage) await noteStep($, e.agentId, at, step.usage).catch(() => undefined)

    return step
  })

  registerStatsView(on)
}
