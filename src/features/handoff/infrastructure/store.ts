import type { EngineInterface } from 'claude-code'

import { STORE_KEY } from '../constants'
import { parseNotes } from '../domain/note'
import type { Notes } from '../domain/note'

/** Sessions may write together; each try is lost to one of them at most. */
const TRIES = 20

export async function readNotes($: EngineInterface): Promise<Notes> {
  return parseNotes(await $.store.get(STORE_KEY))
}

/** Changes the notes, trying again where another session changed them first. */
export async function changeNotes($: EngineInterface, change: (held: Notes) => Notes): Promise<void> {
  for (let i = 0; i < TRIES; i += 1) {
    const { value, version } = await $.store.get(STORE_KEY, { isVersioned: true })
    const { isSet } = await $.store.set(STORE_KEY, change(parseNotes(value)), { ifVersion: version })
    if (isSet) return
  }
}
