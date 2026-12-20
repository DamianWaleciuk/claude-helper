import type { EngineInterface } from 'claude-code'

export type Project = { key: string; name: string }

/** The last part of a path, whichever slash it has; the path itself where there is none. */
export const nameOf = (path: string): string => path.split(/[\\/]/).filter(part => part !== '').pop() ?? path

/** The project a session works in: its repository, else its directory. Never rejects; `key: ''` tells it is unknown. */
export async function projectOf($: EngineInterface): Promise<Project> {
  try {
    const repo = await $.session.repo().catch(() => null)
    if (repo) return { key: repo.root, name: repo.name ?? nameOf(repo.root) }
    const cwd = await $.session.cwd()
    return { key: cwd, name: nameOf(cwd) }
  } catch {
    return { key: '', name: '' }
  }
}
