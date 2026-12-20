import type { EngineInterface } from 'claude-code'

import { wordsIn } from '../../../shared/i18n'
import { readSettings } from '../../../shared/settings/state'
import { readUsage } from '../infrastructure/state'
import { lookOf } from './look'
import { meters } from './meters'

/** What the bars show now, of the transcript on screen, and how. */
export async function readView($: EngineInterface, agentId?: string) {
  const settings = await readSettings($)
  const words = wordsIn(settings.language)

  return { words, look: lookOf(settings), list: meters({ ...(await readUsage($)), settings, words, agentId }) }
}

/** The bar of the context alone, whichever bars the person hid: for a pane that is about it. */
export async function readContextView($: EngineInterface) {
  const settings = await readSettings($)
  const words = wordsIn(settings.language)
  const only = { ...settings, hidden: (['agents', 'session', 'weekly', 'models', 'duration'] as const).slice() }

  return { words, look: lookOf(settings), list: meters({ ...(await readUsage($)), settings: only, words }) }
}
