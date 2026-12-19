import type { EngineInterface } from 'claude-code'

import { syncSettings } from '../../shared/settings/state'
import { syncClaude } from './infrastructure/claude'

export { registerSettings } from './presentation/view'

const TICK_MS = 10_000

export async function startSettings($: EngineInterface): Promise<void> {
  const syncAll = async () => {
    await syncSettings($)
    await syncClaude($)
  }
  // What another window chose.
  $.clock.every(TICK_MS, () => void syncAll().catch(() => undefined))
  await syncAll().catch(() => undefined)
}
