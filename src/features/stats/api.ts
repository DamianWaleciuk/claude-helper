/** What other features may use of this one. */
import type { EngineInterface } from 'claude-code'

import { recordTokens } from './application/record-tokens'
import { statsPorts } from './infrastructure/engine'

/** Counts tokens Claude was spared. Counting never fails what it counts. */
export async function recordSaved($: EngineInterface, saved: number): Promise<void> {
  await recordTokens(statsPorts($), { saved }).catch(() => undefined)
}
