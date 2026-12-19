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

/** How much of a warning a figure is: 0 none, 1 all of it. */
export type Heat = number
/** What it begins with, so that the first step is already seen. */
const FIRST_HEAT = 0.25
const heatBetween = (value: number, from: number, to: number): Heat =>
  value < from ? 0 : value >= to ? 1 : FIRST_HEAT + (1 - FIRST_HEAT) * ((value - from) / (to - from))

export type Thresholds = { warning: number; error: number }

export const heatOf = (percent: number, { warning, error }: Thresholds): Heat => heatBetween(percent, warning, error)

/** By what is left to auto-compact, as a percentage means little on a large window. */
export const contextHeat = ({ tokens, percent, compactAt }: Context, thresholds: Thresholds): Heat => {
  if (compactAt === null || tokens === null) return heatOf(percent ?? 0, thresholds)
  return heatBetween(tokens, compactAt - COMPACT_WARNING, compactAt - COMPACT_ERROR)
}

export const percentOf = (tokens: number, window: number): number =>
  window > 0 ? Math.min(100, Math.round((tokens / window) * 100)) : 0

/** The agent whose context is the fullest. */
export const fullest = (agents: readonly Agent[]): Agent | undefined =>
  [...agents].sort((a, b) => (b.context.percent ?? 0) - (a.context.percent ?? 0))[0]
