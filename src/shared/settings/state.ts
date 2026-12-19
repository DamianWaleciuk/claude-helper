import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import { parseSettings } from './settings'
import type { Settings } from './settings'

const STORE_KEY = 'settings'
const settingsAtom = atom({ plugin: 'session-helper', key: 'settings' } as const, null)

/** The settings for a drawing, which is drawn again as they change. */
export async function readSettings($: EngineInterface): Promise<Settings> {
  // Parsed, as what an older version of the code put there outlives a reload.
  return parseSettings(await read($, settingsAtom))
}

/** Takes over what was saved, by another window too. */
export async function syncSettings($: EngineInterface): Promise<Settings> {
  const saved = parseSettings(await $.store.get(STORE_KEY))
  const held = await read($, settingsAtom)
  if (JSON.stringify(held) !== JSON.stringify(saved)) await update($, settingsAtom, () => saved)

  return saved
}

export async function changeSettings($: EngineInterface, change: (held: Settings) => Partial<Settings>): Promise<Settings> {
  const held = parseSettings(await $.store.get(STORE_KEY))
  const next = { ...held, ...change(held) }
  await $.store.set(STORE_KEY, next)
  await update($, settingsAtom, () => next)

  return next
}
