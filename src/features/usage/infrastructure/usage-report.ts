import { DAY } from '../../../shared/time'
import { SESSION_LIMIT, WEEKLY_LIMIT } from '../constants'
import type { LimitWindow, ModelLimit } from '../domain/usage'

// The lines of `/usage`:
//   Current session: 6% used · 40m of 5h · resets Dec 20, 2:50am (Europe/Berlin)
//   Current week (all models): 58% used · day 3 of 7 · resets Dec 24, 7am (Europe/Berlin)
//   Current week (Fable): 12% used · resets Dec 24, 7am (Europe/Berlin)
const LINE = /^\s*Current (session|week)(?: \(([^)]+)\))?: (\d+(?:\.\d+)?)% used(?:.*\bresets ([^(]+))?/
const ALL_MODELS = /^all models$/i
const TIME = /^(?:([A-Z][a-z]{2}) (\d{1,2})(?:,? (\d{4}))?(?:,| at)? ?)?(\d{1,2})(?::(\d{2}))? ?(am|pm)?$/i
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const LABEL_MAX = 20

/** `Dec 24, 7am` or `2:50am` of this machine's clock: a reset, so the first such time that is not long gone. */
export const parseReset = (text: string, now: number): number | null => {
  const found = TIME.exec(text.trim())
  if (!found) return null
  const [, monthName, day, year, hourText, minutes = '0', half] = found
  const hour = half ? (Number(hourText) % 12) + (half.toLowerCase() === 'pm' ? 12 : 0) : Number(hourText)
  const today = new Date(now)
  if (monthName === undefined) {
    const at = new Date(today.getFullYear(), today.getMonth(), today.getDate(), hour, Number(minutes))
    if (at.getTime() <= now) at.setDate(at.getDate() + 1)
    return at.getTime()
  }
  const month = MONTHS.indexOf(monthName.toLowerCase())
  if (month < 0) return null
  const inYear = (one: number) => new Date(one, month, Number(day), hour, Number(minutes)).getTime()
  if (year !== undefined) return inYear(Number(year))
  // No year is told: after one ends, January is of the next.
  const at = inYear(today.getFullYear())
  return at < now - DAY ? inYear(today.getFullYear() + 1) : at
}

/** The limits the account has, by what `/usage` prints; null where it prints none. */
export const parseUsageReport = (text: string, now: number): { windows: LimitWindow[]; models: ModelLimit[] } | null => {
  const windows: LimitWindow[] = []
  const models: ModelLimit[] = []
  for (const line of text.split('\n')) {
    const found = LINE.exec(line)
    if (!found) continue
    const [, span, name, percentText, reset] = found
    const percent = Number(percentText)
    const resetsAt = reset === undefined ? null : parseReset(reset, now)
    if (span === 'session') windows.push({ kind: SESSION_LIMIT.kind, percent, resetsAt })
    else if (name === undefined || ALL_MODELS.test(name)) windows.push({ kind: WEEKLY_LIMIT.kind, percent, resetsAt })
    else models.push({ label: name.slice(0, LABEL_MAX), percent, resetsAt })
  }
  return windows.length > 0 ? { windows, models } : null
}

/** The plan alone: the same answer names the person, which is nothing to keep. */
export const parsePlan = (text: string): string | null => {
  try {
    const { subscriptionType } = JSON.parse(text) as { subscriptionType?: unknown }
    return typeof subscriptionType === 'string' && subscriptionType !== '' ? subscriptionType.slice(0, LABEL_MAX) : null
  } catch {
    return null
  }
}
