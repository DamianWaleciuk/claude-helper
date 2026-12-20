import type { Project } from '../../../shared/project'
import { dayOf } from '../../../shared/time'
import { addToProject } from '../domain/projects'
import type { Projects } from '../domain/projects'
import { addToDay } from '../domain/tokens'
import type { Days, Tokens } from '../domain/tokens'

export type StatsPorts = {
  now: () => Promise<number>
  /** Safe with other sessions changing the days too. */
  changeDays: (change: (days: Days) => Days) => Promise<void>
  /** Safe with other sessions changing the projects too. */
  changeProjects: (change: (projects: Projects) => Projects) => Promise<void>
  project: () => Promise<Project>
  addToSession: (tokens: Partial<Tokens>) => Promise<void>
}

/** Counts the tokens of a turn, an agent's too, or those a trimmed output spared. */
export const recordTokens = async (ports: StatsPorts, tokens: Partial<Tokens>): Promise<void> => {
  const day = dayOf(await ports.now())
  const project = await ports.project()
  await ports.addToSession(tokens)
  await ports.changeDays(days => addToDay(days, day, tokens))
  // What a trimmed output spared is no work of a project: it is not worth a write on the way of a tool.
  const isSavedOnly = Object.entries(tokens).every(([key, value]) => key === 'saved' || value === undefined)
  if (project.key !== '' && !isSavedOnly) await ports.changeProjects(projects => addToProject(projects, project, day, tokens))
}
