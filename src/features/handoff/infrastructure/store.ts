import type { EngineInterface } from 'claude-code'

import { changeStored } from '../../../shared/store'
import { STORE_KEY } from '../constants'
import { parseNotes } from '../domain/note'
import type { Notes } from '../domain/note'

export async function readNotes($: EngineInterface): Promise<Notes> {
  return parseNotes(await $.store.get(STORE_KEY))
}

/** Changes the notes, trying again where another session changed them first. */
export async function changeNotes($: EngineInterface, change: (held: Notes) => Notes): Promise<void> {
  await changeStored($, STORE_KEY, parseNotes, change)
}
