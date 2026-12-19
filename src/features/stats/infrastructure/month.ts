import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

const monthAtom = atom({ plugin: 'session-helper', key: 'statsMonth' } as const, null as string | null)

/** The month looked at, `2026-01`; null for the one it is. */
export async function readMonth($: EngineInterface): Promise<string | null> {
  return read($, monthAtom)
}

export async function chooseMonth($: EngineInterface, month: string): Promise<void> {
  await update($, monthAtom, () => month)
}
