import { RHYTHM_DAYS } from '../constants'
import type { Days } from './tokens'

/** The local day, `2026-12-21`, to the cost of each of its 24 hours. */
export type Hours = Record<string, number[]>

const HOURS_OF_DAY = 24
const DAYS_OF_WEEK = 7
const DAY_KEY = /^\d{4}-\d\d-\d\d$/

const partsOf = (day: string): [number, number, number] => {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number)
  return [year, month, date]
}

const keyOf = (date: Date): string => {
  const two = (part: number) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

/** Adds to an hour of a day and keeps the newest `RHYTHM_DAYS` days alone: older ones are of no chart. */
export const addToHour = (hours: Hours, day: string, hour: number, usd: number): Hours => {
  const held = hours[day] ?? Array.from({ length: HOURS_OF_DAY }, () => 0)
  const all: Hours = { ...hours, [day]: held.map((value, at) => (at === hour ? value + usd : value)) }
  return Object.fromEntries(Object.entries(all).sort(([a], [b]) => a.localeCompare(b)).slice(-RHYTHM_DAYS))
}

const isCost = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0

/** What was saved, less what is damaged. */
export const parseHours = (saved: unknown): Hours => {
  if (typeof saved !== 'object' || saved === null || Array.isArray(saved)) return {}
  return Object.fromEntries(
    Object.entries(saved as Record<string, unknown>).filter(
      ([day, costs]) => DAY_KEY.test(day) && Array.isArray(costs) && costs.length === HOURS_OF_DAY && costs.every(isCost),
    ),
  ) as Hours
}

/** The day keys of the `length` days that end with `today`, oldest first. By the calendar, as a change of the clocks moves a step of 24 hours. */
export const daysUntil = (today: string, length: number): string[] => {
  const [year, month, date] = partsOf(today)
  return Array.from({ length }, (_, i) => keyOf(new Date(year, month - 1, date - (length - 1 - i))))
}

/** Monday is 0. */
const weekdayOf = (day: string): number => {
  const [year, month, date] = partsOf(day)
  return (new Date(year, month - 1, date).getDay() + DAYS_OF_WEEK - 1) % DAYS_OF_WEEK
}

/** The cost of each day of the week, Monday first, of the days given. */
export const byWeekday = (days: Days, keys: readonly string[]): number[] => {
  const sums = Array.from({ length: DAYS_OF_WEEK }, () => 0)
  for (const key of keys) sums[weekdayOf(key)] = (sums[weekdayOf(key)] ?? 0) + (days[key]?.usd ?? 0)
  return sums
}

/** The cost of each hour of the days given. */
export const byHour = (hours: Hours, keys: readonly string[]): number[] => {
  const usd = Array.from({ length: HOURS_OF_DAY }, () => 0)
  for (const key of keys) (hours[key] ?? []).forEach((cost, at) => (usd[at] = (usd[at] ?? 0) + cost))
  return usd
}

/** The first day that has hours counted; null with none. */
export const firstDay = (hours: Hours): string | null => Object.keys(hours).sort()[0] ?? null

/** The weeks until the one of `today`, oldest first, each as its seven days from Monday; those of this week still to come are in it. */
export const weeksUntil = (today: string, count: number): string[][] => {
  const [year, month, date] = partsOf(today)
  const sunday = keyOf(new Date(year, month - 1, date + DAYS_OF_WEEK - 1 - weekdayOf(today)))
  const days = daysUntil(sunday, count * DAYS_OF_WEEK)
  return Array.from({ length: count }, (_, at) => days.slice(at * DAYS_OF_WEEK, (at + 1) * DAYS_OF_WEEK))
}

const sumOf = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0)

/**
 * Where the heaviest `span` in a row begin, round the end too, and their share; null with nothing counted.
 * Of equals, the one that begins with the most, so that a single hour is not told with empty ones before it; then the earlier.
 */
export const busiest = (values: readonly number[], span: number): { from: number; share: number } | null => {
  const sum = sumOf(values)
  if (sum <= 0) return null
  const stretch = (from: number) => sumOf(Array.from({ length: span }, (_, i) => values[(from + i) % values.length] ?? 0))
  let from = 0
  for (let at = 1; at < values.length; at += 1) {
    const [more, most] = [stretch(at), stretch(from)]
    if (more > most || (more === most && (values[at] ?? 0) > (values[from] ?? 0))) from = at
  }
  return { from, share: (stretch(from) / sum) * 100 }
}

/** The share of Saturday and Sunday, of costs by day of the week, Monday first; null with nothing counted. */
export const weekendShare = (weekdays: readonly number[]): number | null => {
  const sum = sumOf(weekdays)
  return sum > 0 ? (sumOf(weekdays.slice(DAYS_OF_WEEK - 2)) / sum) * 100 : null
}

const MONTH_LENGTH = '2026-01'.length

/** Whether days of a month are still kept apart, and not summed up into it. */
export const hasDaysOf = (days: Days, month: string): boolean =>
  Object.keys(days).some(key => key.length > MONTH_LENGTH && key.startsWith(`${month}-`))

/** The weeks of a month, `2026-01`, each from Monday, with null where a day is of another month. */
export const monthGrid = (month: string): (string | null)[][] => {
  const [year, number] = partsOf(month)
  const length = new Date(year, number, 0).getDate()
  const keys = Array.from({ length }, (_, at) => keyOf(new Date(year, number - 1, at + 1)))
  const cells: (string | null)[] = [...Array.from({ length: weekdayOf(keys[0] ?? month) }, () => null), ...keys]
  while (cells.length % DAYS_OF_WEEK !== 0) cells.push(null)
  return Array.from({ length: cells.length / DAYS_OF_WEEK }, (_, at) => cells.slice(at * DAYS_OF_WEEK, (at + 1) * DAYS_OF_WEEK))
}
