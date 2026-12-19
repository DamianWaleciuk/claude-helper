import type { On } from 'claude-code'

import { recordTurn } from './application/record-turn'
import { statsPorts, toTokens } from './infrastructure/engine'
import { registerStatsView } from './presentation/view'

/** Tokens by day, the pace of the limits, and what is left to auto-compact. */
export const registerStats = (on: On): void => {
  on('turn.complete', async ($, e, next) => {
    const done = await next(e)
    // Counting never fails a turn.
    if (e.usage) await recordTurn(statsPorts($), toTokens(e.usage)).catch(() => undefined)

    return done
  })

  registerStatsView(on)
}
