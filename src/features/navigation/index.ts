import type { EngineInterface, On } from 'claude-code'

import { wordsIn } from '../../shared/i18n'
import { LANGUAGE_CODES, readLanguage } from '../../shared/i18n/languages'
import { closeLimits, openPane, retitlePanes } from '../../shared/panes'
import type { PaneName } from '../../shared/panes'
import { changeSettings, syncSettings } from '../../shared/settings/state'
import { saveBand } from './infrastructure/band'
import { registerBandOrder } from './presentation/band-order'

const COMMAND = 'limits'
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
  await $.command.register({
    name: COMMAND,
    description: wordsIn((await syncSettings($)).language).commandAbout,
    argumentHint: '[stats | settings | language <code>]',
  })
  $.clock.every(TICK_MS, () => void saveBand($).catch(() => undefined))
  void closeOldPane($).catch(() => undefined)
}

/** The limits in the apps, which draw themselves in the band, and `/limits [stats | settings | language <code>]` everywhere. */
export const registerNavigation = (on: On): void => {
  // An app joins after the session began.
  on('session.attach', { surface: ['vscode', 'desktop'] }, ($, e, next) => {
    void closeLimits($).catch(() => undefined)

    return next(e)
  })

  on('command.run', { command: COMMAND }, async ($, e) => {
    const [what = '', ...rest] = e.args.trim().split(/\s+/)
    if (what === 'language') {
      const language = readLanguage(rest.join(' '))
      const words = wordsIn((await syncSettings($)).language)
      if (language === undefined) return { text: `${words.unknownLanguage} ${LANGUAGE_CODES.join(', ')}` }
      await changeSettings($, () => ({ language }))
      await retitlePanes($)

      return { text: `✓ ${wordsIn(language).language}: ${language}` }
    }
    const pane: PaneName = what === 'stats' || what === 'settings' ? what : 'limits'
    const words = wordsIn((await syncSettings($)).language)
    if (pane === 'limits' && (await isInApp($))) return { text: words.inBand }
    const isPlaced = await openPane($, pane, true)

    return { text: isPlaced ? words.opened : words.noRoom }
  })

  registerBandOrder(on)
}
