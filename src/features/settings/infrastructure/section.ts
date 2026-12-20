import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

const sectionAtom = atom({ plugin: 'session-helper', key: 'settingsSection' } as const, null)

/** The group of settings looked at; null before one is chosen. */
export async function readSection($: EngineInterface): Promise<string | null> {
  return read($, sectionAtom)
}

export async function chooseSection($: EngineInterface, id: string): Promise<void> {
  await update($, sectionAtom, () => id)
}
