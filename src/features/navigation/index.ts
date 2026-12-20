import type { EngineInterface, On } from 'claude-code'

import { wordsIn } from '../../shared/i18n'
import { LANGUAGE_CODES, readLanguage } from '../../shared/i18n/languages'
import { closeLimits, openPane, retitlePanes } from '../../shared/panes'
import type { PaneName } from '../../shared/panes'
import { changeSettings, syncSettings } from '../../shared/settings/state'
import { refreshContext } from '../context/api'
import { askHandoff, resumeHandoff } from '../handoff/api'
import { saveBand } from './infrastructure/band'
import { registerBandOrder } from './presentation/band-order'

const COMMAND = 'helper'
/** The first name of the command, still served. */
const OLD_COMMAND = 'limits'
const ARGUMENT_HINT = '[stats | context | settings | handoff | resume | language <code>]'
const TICK_MS = 2_000

/** The apps draw the limits in the band above the prompt; the terminal has them under its own. */
async function isInApp($: EngineInterface): Promise<boolean> {
  return (await $.session.surfaces()).some(surface => surface !== 'terminal')
}

/** An older version opened the limits as a pane. */
async function closeOldPane($: EngineInterface): Promise<void> {
  if (await isInApp($)) await closeLimits($)
}

export async function startNavigation($: EngineInterface): Promise<void> {
  const words = wordsIn((await syncSettings($)).language)
  await $.command.register({ name: COMMAND, description: words.commandAbout, argumentHint: ARGUMENT_HINT })
  await $.command.register({ name: OLD_COMMAND, description: words.commandAboutOld, argumentHint: ARGUMENT_HINT })
  $.clock.every(TICK_MS, () => void saveBand($).catch(() => undefined))
  void closeOldPane($).catch(() => undefined)
}

/** The limits in the apps, which draw themselves in the band, and `/helper [stats | context | settings | handoff | resume | language <code>]` everywhere. */
export const registerNavigation = (on: On): void => {
  // An app joins after the session began.
  on('session.attach', { surface: ['vscode', 'desktop'] }, ($, e, next) => {
    void closeLimits($).catch(() => undefined)

    return next(e)
  })

  for (const command of [COMMAND, OLD_COMMAND]) on('command.run', { command }, runCommand)

  registerBandOrder(on)
}

async function runCommand($: EngineInterface, e: { args: string }): Promise<{ text: string }> {
  const [what = '', ...rest] = e.args.trim().split(/\s+/)
  if (what === 'language') {
    const language = readLanguage(rest.join(' '))
    const words = wordsIn((await syncSettings($)).language)
    if (language === undefined) return { text: `${words.unknownLanguage} ${LANGUAGE_CODES.join(', ')}` }
    await changeSettings($, () => ({ language }))
    await retitlePanes($)

    return { text: `✓ ${wordsIn(language).language}: ${language}` }
  }
  if (what === 'handoff') return { text: await askHandoff($) }
  if (what === 'resume') return { text: await resumeHandoff($) }
  const words = wordsIn((await syncSettings($)).language)
  const isNamed = what === 'stats' || what === 'context' || what === 'settings'
  if (!isNamed && (await isInApp($))) return { text: words.inBand }
  // The terminal has the bars under its prompt already; the settings draw them on top, with the rest under them.
  const pane: PaneName = isNamed ? what : 'settings'
  if (pane === 'context') await refreshContext($)
  const isPlaced = await openPane($, pane, true)

  return { text: isPlaced ? words.opened : words.noRoom }
}
