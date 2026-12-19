import type { EngineInterface, ModelUsage, On } from 'claude-code'

import { recordTokens } from './application/record-tokens'
import { startCost, statsPorts, takeCost, toTokens } from './infrastructure/engine'
import { registerStatsView } from './presentation/view'

async function countTurn($: EngineInterface, usage: ModelUsage): Promise<void> {
  await recordTokens(statsPorts($), { ...toTokens(usage), usd: await takeCost($) })
}

export async function startStats($: EngineInterface): Promise<void> {
  await startCost($).catch(() => undefined)
}

/** Tokens by day, the pace of the limits, and what is left to auto-compact. */
export const registerStats = (on: On): void => {
  on('turn.complete', async ($, e, next) => {
    const done = await next(e)
    // Counting never fails a turn.
    const { usage } = e
    if (usage) await countTurn($, usage).catch(() => undefined)

    return done
  })

  registerStatsView(on)
}
