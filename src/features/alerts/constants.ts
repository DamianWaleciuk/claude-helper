import { HOUR } from '../../shared/time'

export const TICK_MS = 10_000
/** A reset is news only for a limit used this much, and only so long after. */
export const RESET_FROM_PERCENT = 80
export const RESET_MAX_AGE = HOUR
/** A limit that runs out is told from this much used, and once the rest lasts under this share of its time: an hour of the session. */
export const PACE_FROM_PERCENT = 50
export const PACE_WITHIN = 0.2
/** A smaller cache is not worth a word. */
export const CACHE_FROM_TOKENS = 50_000
export const TOAST_MS = 10_000
/** A person who is away is told after this long, and not if they are back before. */
export const STATE_DELAY_MS = 15_000
/** One key, so a new word takes the place of the old one. */
export const STATE_KEY = 'state'
