import type { Project } from '../../../shared/project'
import { MONTH_DAYS, PROJECT_KEPT_MONTHS, PROJECTS_SHOWN, WEEK_DAYS } from '../constants'
import { addToDay, monthOf, parseDays, sumOfLast, sumOfMonth } from './tokens'
import type { Days, Tokens } from './tokens'

export type Projects = Record<string, { name: string; days: Days }>

const monthNumber = (month: string): number => {
  const [year = 0, number = 1] = month.split('-').map(Number)
  return year * 12 + number - 1
}

/** Adds to a project's day, and forgets the projects nothing was counted for in `PROJECT_KEPT_MONTHS`. */
export const addToProject = (projects: Projects, project: Project, day: string, tokens: Partial<Tokens>): Projects => {
  const held = projects[project.key]
  const next: Projects = { ...projects, [project.key]: { name: project.name, days: addToDay(held?.days ?? {}, day, tokens) } }
  const oldest = monthNumber(monthOf(day)) - PROJECT_KEPT_MONTHS
  return Object.fromEntries(
    Object.entries(next).filter(([, { days }]) => {
      const newest = Object.keys(days).sort().pop()
      return newest !== undefined && monthNumber(monthOf(newest)) >= oldest
    }),
  )
}

/** What was saved, less what is damaged. */
export const parseProjects = (saved: unknown): Projects => {
  if (typeof saved !== 'object' || saved === null || Array.isArray(saved)) return {}
  return Object.fromEntries(
    Object.entries(saved as Record<string, unknown>).flatMap(([key, one]) => {
      if (typeof one !== 'object' || one === null) return []
      const { name, days } = one as { name?: unknown; days?: unknown }
      return typeof name === 'string' && typeof days === 'object' && days !== null && !Array.isArray(days)
        ? [[key, { name, days: parseDays(days) }]]
        : []
    }),
  )
}

/** `rest` is the sum of those not shown, null where all are. `share` is of the 30 days' cost, 0 to 100. */
export type ProjectRow = { name: string; today: number; week: number; month: number; share: number }

const percent = (part: number, whole: number): number => (whole > 0 ? (part / whole) * 100 : 0)

export const projectRows = (projects: Projects, today: string): { rows: ProjectRow[]; rest: ProjectRow | null } => {
  const costOf = (days: Days, length: number): number => sumOfLast(days, today, length).usd
  const all = Object.values(projects)
    .filter(({ days }) => {
      const { input, output, cache, usd } = sumOfLast(days, today, MONTH_DAYS)
      return input + output + cache + usd > 0
    })
    .map(({ name, days }) => ({ name, today: costOf(days, 1), week: costOf(days, WEEK_DAYS), month: costOf(days, MONTH_DAYS) }))
    .sort((a, b) => b.month - a.month || a.name.localeCompare(b.name))
  const total = all.reduce((sum, one) => sum + one.month, 0)
  const rows = all.map(one => ({ ...one, share: percent(one.month, total) }))
  const rest = rows.slice(PROJECTS_SHOWN)
  return {
    rows: rows.slice(0, PROJECTS_SHOWN),
    rest: rest.length === 0
      ? null
      : rest.reduce((sum, one) => ({
          ...sum, today: sum.today + one.today, week: sum.week + one.week, month: sum.month + one.month, share: sum.share + one.share,
        }), { name: '', today: 0, week: 0, month: 0, share: 0 }),
  }
}

export const projectsOfMonth = (
  projects: Projects,
  month: string,
): { rows: { name: string; usd: number; share: number }[]; rest: { usd: number; share: number } | null } => {
  const all = Object.values(projects)
    .map(({ name, days }) => ({ name, usd: sumOfMonth(days, month).usd }))
    .filter(({ usd }) => usd > 0)
    .sort((a, b) => b.usd - a.usd || a.name.localeCompare(b.name))
  const total = all.reduce((sum, one) => sum + one.usd, 0)
  const rows = all.map(one => ({ ...one, share: percent(one.usd, total) }))
  const rest = rows.slice(PROJECTS_SHOWN)
  return {
    rows: rows.slice(0, PROJECTS_SHOWN),
    rest: rest.length === 0 ? null : { usd: rest.reduce((s, o) => s + o.usd, 0), share: rest.reduce((s, o) => s + o.share, 0) },
  }
}
