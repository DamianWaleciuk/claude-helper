import { DAY, HOUR, MINUTE } from '../../shared/time'

/** How often the countdown moves on and other sessions' readings are taken over. */
export const TICK_MS = 10_000

/** The limits by the name Claude Code gives them, and how long each lasts. */
export const SESSION_LIMIT = { kind: 'five_hour', length: 5 * HOUR }
export const WEEKLY_LIMIT = { kind: 'seven_day', length: 7 * DAY }

/** How often Claude Code is asked for the limits of the account, and how soon again after a reset. */
export const ACCOUNT_EVERY = 5 * MINUTE
export const ACCOUNT_RETRY = MINUTE
/** An older answer is not shown: the account may have changed, or the login ended. */
export const ACCOUNT_MAX_AGE = HOUR

/** Tokens left to auto-compact from which the context begins to turn red, and is red. */
export const COMPACT_WARNING = 20_000
export const COMPACT_ERROR = 5_000

/** Below this share of a limit's time its pace says nothing yet. */
export const PACE_MIN_ELAPSED = 0.05

/** How narrow a bar gets with the window, and how wide at most, by the setting. */
export const BAR_MIN = 6
export const BAR_MAX = { narrow: 12, normal: 24, wide: 40 }
/** Agents listed by name in the statistics. */
export const AGENTS_SHOWN = 5
