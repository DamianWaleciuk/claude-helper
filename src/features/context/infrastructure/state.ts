import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import { pictureOf } from '../domain/picture'
import type { ContextPicture } from '../domain/picture'

// The atom is in the file of its `read` and `update`. Change the `shape` with the fields of its value.
const pictureAtom = atom({ plugin: 'session-helper', key: 'contextPicture' } as const, null, { shape: 'picture-1' })

export async function readPicture($: EngineInterface): Promise<ContextPicture | null> {
  return read($, pictureAtom)
}

/** Reads the breakdown anew (counted on this machine: no request, no tokens). A failed read keeps the picture held. */
export async function refreshContext($: EngineInterface): Promise<void> {
  try {
    const { context } = await $.session.usage({ breakdown: 'summary' })
    if (!context.breakdown) return
    const picture = pictureOf(context.breakdown)
    if (JSON.stringify(await read($, pictureAtom)) !== JSON.stringify(picture)) await update($, pictureAtom, () => picture)
  } catch {
    // The held picture stays.
  }
}
