import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

const bandAtom = atom({ plugin: 'session-helper', key: 'navigationBand' } as const, [], { shape: 'band-1' })

/** As last drawn. A drawing may write no state, so it waits here for the next tick. */
let drawn: readonly string[] | null = null
/** What of it is saved already, so that a tick with nothing new asks for nothing. */
let saved: readonly string[] | null = null

export const noteBand = (plugins: readonly string[]): void => {
  drawn = plugins
}

/** The plugins in the band above the prompt, from the top, ours among them while it is there. */
export async function readBand($: EngineInterface): Promise<string[]> {
  return read($, bandAtom)
}

export async function saveBand($: EngineInterface): Promise<void> {
  const plugins = drawn
  if (plugins === saved) return
  saved = plugins
  if (plugins !== null && (await read($, bandAtom)).join() !== plugins.join()) await update($, bandAtom, () => [...plugins])
}
