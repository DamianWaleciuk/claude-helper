import { DAY } from '../../shared/time'

/** A note older than this is not offered: the work has moved on. */
export const NOTE_MAX_AGE = 7 * DAY
export const STORE_KEY = 'handoff-1'
export const TICK_MS = 2_000
export const RETRY_DELAY_MS = 1
export const TOAST_MS = 8_000

export const HANDOFF_PROMPT =
  'Write a handoff note so that this work can go on in a new conversation that sees none of this one. Answer with the note alone, no introduction and no closing. In it: the goal; what is done; what is under way and its state; the next step; every decision with its reason; what was tried and dropped, and why; exact names of files, commands, branches and figures. Leave out what the repository already tells.'
