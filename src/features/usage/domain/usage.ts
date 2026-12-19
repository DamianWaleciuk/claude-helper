import type { UsageContext, UsageLimits, UsageLimitWindow } from '../../../../types'

export type Context = UsageContext
export type Limits = UsageLimits
export type LimitWindow = UsageLimitWindow

/** The newer reading wins; on a tie the held one stays. */
export const newest = (held: Limits | null, other: Limits | null): Limits | null =>
  other !== null && (held === null || other.takenAt > held.takenAt) ? other : held

/** Past its reset, a window's percentage no longer holds. */
export const isExpired = (window: LimitWindow, now: number): boolean =>
  window.resetsAt !== null && window.resetsAt <= now

export type Level = 'success' | 'warning' | 'error'

export const levelOf = (percent: number): Level =>
  percent >= 90 ? 'error' : percent >= 70 ? 'warning' : 'success'
