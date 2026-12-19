import { PACE_MIN_ELAPSED } from '../constants'
import { isExpired } from './usage'
import type { LimitWindow } from './usage'

export type Pace = { kind: 'early' } | { kind: 'lasts' } | { kind: 'runsOut'; at: number }

/** Whether a limit lasts until its reset if used as fast as since its start; null without a current reading. */
export const paceOf = (window: LimitWindow, length: number, now: number): Pace | null => {
  if (window.resetsAt === null || isExpired(window, now)) return null
  if (window.percent >= 100) return { kind: 'runsOut', at: now }
  const elapsed = now - (window.resetsAt - length)
  if (elapsed < length * PACE_MIN_ELAPSED) return { kind: 'early' }
  if (window.percent <= 0) return { kind: 'lasts' }
  const at = now + ((100 - window.percent) * elapsed) / window.percent
  return at >= window.resetsAt ? { kind: 'lasts' } : { kind: 'runsOut', at }
}
