import type { EngineInterface, On } from 'claude-code'

import { startCost } from './infrastructure/engine'
import { registerStatsView } from './presentation/view'

export async function startStats($: EngineInterface): Promise<void> {
  await startCost($).catch(() => undefined)
}

/** Tokens by day, who spent them, the pace of the limits, and what is left to auto-compact. */
export const registerStats = (on: On): void => {
  registerStatsView(on)
}
