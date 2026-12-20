import type { Project } from '../../../shared/project'
import { dayOf, hourOf } from '../../../shared/time'
import { addToProject } from '../domain/projects'
import type { Projects } from '../domain/projects'
import { addToHour } from '../domain/rhythm'
import type { Hours } from '../domain/rhythm'
import { addToDay } from '../domain/tokens'
import type { Days, Tokens } from '../domain/tokens'

export type StatsPorts = {
  now: () => Promise<number>
  /** Safe with other sessions changing the days too. */
  changeDays: (change: (days: Days) => Days) => Promise<void>
  /** Safe with other sessions changing the projects too. */
  changeProjects: (change: (projects: Projects) => Projects) => Promise<void>
  /** Safe with other sessions changing the hours too. */
  changeHours: (change: (hours: Hours) => Hours) => Promise<void>
  project: () => Promise<Project>
  addToSession: (tokens: Partial<Tokens>) => Promise<void>
}

/** Counts the tokens of a turn, an agent's too, or those a trimmed output spared. */
export const recordTokens = async (ports: StatsPorts, tokens: Partial<Tokens>): Promise<void> => {
  const now = await ports.now()
  const day = dayOf(now)
  const project = await ports.project()
  await ports.addToSession(tokens)
  await ports.changeDays(days => addToDay(days, day, tokens))
  // The cost of a turn is known as it ends, so it is of the hour it ended in.
  const usd = tokens.usd ?? 0
  if (usd > 0) await ports.changeHours(hours => addToHour(hours, day, hourOf(now), usd))
  // What a trimmed output spared is no work of a project: it is not worth a write on the way of a tool.
  const isSavedOnly = Object.entries(tokens).every(([key, value]) => key === 'saved' || value === undefined)
  if (project.key !== '' && !isSavedOnly) await ports.changeProjects(projects => addToProject(projects, project, day, tokens))
}
