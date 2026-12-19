import type { UsageAccount } from '../../../../types'
import { ACCOUNT_EVERY, ACCOUNT_RETRY } from '../constants'

/** What Claude Code says of the whole account: the plan, and every limit it has. */
export type Account = UsageAccount

/** Asked again from time to time, and sooner where a limit was reset since the last answer. */
export const isAccountDue = (held: Account | null, askedAt: number, now: number): boolean => {
  if (now - askedAt >= ACCOUNT_EVERY) return true
  const resets = held === null ? [] : [...held.windows, ...held.models].map(one => one.resetsAt)
  const wasReset = resets.some(at => at !== null && held !== null && at > held.takenAt && at <= now)
  return wasReset && now - askedAt >= ACCOUNT_RETRY
}
