import type { UsageAgent, UsageContext, UsageLimits, UsageLimitWindow, UsageModelLimit } from '../../../../types'
import { COMPACT_ERROR, COMPACT_WARNING } from '../constants'

export type Agent = UsageAgent
export type Context = UsageContext
export type Limits = UsageLimits
export type LimitWindow = UsageLimitWindow
export type ModelLimit = UsageModelLimit

/** The newer reading wins; on a tie the held one stays. */
export const newest = (held: Limits | null, other: Limits | null): Limits | null =>
  other !== null && (held === null || other.takenAt > held.takenAt) ? other : held

/** Past its reset, a window's percentage no longer holds. */
export const isExpired = (window: LimitWindow, now: number): boolean =>
  window.resetsAt !== null && window.resetsAt <= now

export type Level = 'ok' | 'warning' | 'error'
export type Thresholds = { warning: number; error: number }

export const levelOf = (percent: number, { warning, error }: Thresholds): Level =>
  percent >= error ? 'error' : percent >= warning ? 'warning' : 'ok'

/** By what is left to auto-compact, as a percentage means little on a large window. */
export const contextLevel = ({ tokens, percent, compactAt }: Context, thresholds: Thresholds): Level => {
  if (compactAt === null || tokens === null) return levelOf(percent ?? 0, thresholds)
  const left = compactAt - tokens
  return left <= COMPACT_ERROR ? 'error' : left <= COMPACT_WARNING ? 'warning' : 'ok'
}

export const percentOf = (tokens: number, window: number): number =>
  window > 0 ? Math.min(100, Math.round((tokens / window) * 100)) : 0

/** The agent whose context is the fullest. */
export const fullest = (agents: readonly Agent[]): Agent | undefined =>
  [...agents].sort((a, b) => (b.context.percent ?? 0) - (a.context.percent ?? 0))[0]
