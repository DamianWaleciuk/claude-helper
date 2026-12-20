import type { EngineInterface, ModelUsage, On } from 'claude-code'

import { recordTokens } from './application/record-tokens'
import { startCost, statsPorts, takeCost, toTokens } from './infrastructure/engine'
import { noteStep } from './infrastructure/steps'
import { registerStatsView } from './presentation/view'

async function countTurn($: EngineInterface, usage: ModelUsage): Promise<void> {
  await recordTokens(statsPorts($), { ...toTokens(usage), ...(await takeCost($)) })
}

export async function startStats($: EngineInterface): Promise<void> {
  await startCost($).catch(() => undefined)
}

/** Tokens by day, who spent them, the pace of the limits, and what is left to auto-compact. */
export const registerStats = (on: On): void => {
  on('turn.complete', async ($, e, next) => {
    const done = await next(e)
    // Counting never fails a turn.
    const { usage } = e
    if (usage) await countTurn($, usage).catch(() => undefined)

    return done
  })

  on('turn.step', async function* ($, e, next) {
    // The cache lives from the start of a request.
    const at = await $.clock.now()
    const step = yield* next(e)
    if (step.usage) await noteStep($, e.agentId, at, step.usage).catch(() => undefined)

    return step
  })

  registerStatsView(on)
}
