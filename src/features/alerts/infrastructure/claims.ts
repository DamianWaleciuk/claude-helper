import type { EngineInterface } from 'claude-code'

import { isSameReset } from '../domain/alerts'

const STORE_KEY = 'alerts-resets-1'

/** Takes it on this window to tell of a reset; false where another window has, or is just about to. */
export async function claimReset($: EngineInterface, id: string, resetsAt: number, length: number): Promise<boolean> {
  const { value, version } = await $.store.get(STORE_KEY, { isVersioned: true })
  const told = (typeof value === 'object' && value !== null ? value : {}) as Record<string, number>
  if (isSameReset(told[id], resetsAt, length)) return false
  return (await $.store.set(STORE_KEY, { ...told, [id]: resetsAt }, { ifVersion: version })).isSet
}
