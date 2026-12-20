import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

const weekAtom = atom({ plugin: 'session-helper', key: 'statsWeek' } as const, null as string | null)

/** The week of the busy times looked at, by its Monday, `2026-01-05`; null for all of them together. */
export async function readWeek($: EngineInterface): Promise<string | null> {
  return read($, weekAtom)
}

export async function chooseWeek($: EngineInterface, week: string | null): Promise<void> {
  await update($, weekAtom, () => week)
}
