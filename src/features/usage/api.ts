import type { EngineInterface } from 'claude-code'

import { refreshCompact } from './application/refresh-compact'
import { enginePorts } from './infrastructure/engine-ports'

/** What other features may use of this one. */
export { AGENTS_SHOWN, SESSION_LIMIT, WEEKLY_LIMIT } from './constants'
export { paceOf } from './domain/pace'
export type { Pace } from './domain/pace'
export type { Agent, Context, Limits } from './domain/usage'
export { readUsage } from './infrastructure/state'
export { drawMeters } from './presentation/meters-row'
export { readContextView, readView } from './presentation/read-view'

/** To be called after a change to auto-compact. */
export async function compactChanged($: EngineInterface): Promise<void> {
  await refreshCompact(enginePorts($))
}
