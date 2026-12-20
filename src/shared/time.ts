export const MINUTE = 60_000
export const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR

/** Time left, rounded up, so it never says 0m before the end. */
export const countdown = (ms: number): string => {
  const total = Math.max(1, Math.ceil(ms / MINUTE))
  const days = Math.floor(total / 1440)
  const hours = Math.floor((total % 1440) / 60)
  const minutes = total % 60
  if (days > 0) return `${days}d ${hours}h`
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`
}

/** Time passed, in whole minutes; the hours go on over a day. */
export const duration = (ms: number): string => {
  const total = Math.max(0, Math.floor(ms / MINUTE))
  const hours = Math.floor(total / 60)
  return hours > 0 ? `${hours}h ${total % 60}m` : `${total}m`
}

/** The local day as `2026-01-31`, which also sorts by time. */
export const dayOf = (now: number): string => {
  const date = new Date(now)
  const two = (part: number) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

/** The local hour, 0 to 23. */
export const hourOf = (now: number): number => new Date(now).getHours()
