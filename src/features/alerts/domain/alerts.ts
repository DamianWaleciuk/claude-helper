import type { Pace } from '../../usage/api'
import { CACHE_FROM_TOKENS, PACE_FROM_PERCENT, PACE_WITHIN, RESET_FROM_PERCENT, RESET_MAX_AGE } from '../constants'

/** A limit as it stands: `id` tells it from the others, `length` is how long it lasts. */
export type Watched = { id: string; label: string; length: number; percent: number; resetsAt: number; pace: Pace | null }

/** Of the limits seen last, those nearly used up whose reset has come since. */
export const resetsOf = (seen: readonly Watched[], now: number): Watched[] =>
  seen.filter(({ percent, resetsAt }) => percent >= RESET_FROM_PERCENT && resetsAt <= now && now - resetsAt < RESET_MAX_AGE)

/** When a limit runs out at this pace, where that is soon. One used up already is told by Claude Code. */
export const runsOutSoon = ({ percent, length, pace }: Watched, now: number): number | null =>
  percent >= PACE_FROM_PERCENT && percent < 100 && pace?.kind === 'runsOut' && pace.at - now <= length * PACE_WITHIN ? pace.at : null

/** The same reset, though one source tells it to the minute and another to the second. */
export const isSameReset = (a: number | undefined, b: number, length: number): boolean =>
  a !== undefined && Math.abs(a - b) < length / 2

export type Cache = { isWarm: boolean; recacheTokens?: number }

/** The tokens the next message writes anew; null where the cache is warm or small. */
export const expiredTokens = (cache: Cache | undefined): number | null => {
  const tokens = cache?.recacheTokens ?? 0
  return cache !== undefined && !cache.isWarm && tokens >= CACHE_FROM_TOKENS ? tokens : null
}
