import type { EngineInterface, On, RenderSurface } from 'claude-code'

import { wordsIn } from '../../shared/i18n'
import { LANGUAGE_CODES, readLanguage } from '../../shared/i18n/languages'
import { closeLimits, openPane, retitlePanes } from '../../shared/panes'
import type { PaneName } from '../../shared/panes'
import { changeSettings, syncSettings } from '../../shared/settings/state'
import { saveBand } from './infrastructure/band'
import { registerBandOrder } from './presentation/band-order'

const COMMAND = 'limits'
const TICK_MS = 2_000

/** Opens what stays on screen, which the terminal has under its prompt. A pane that fails to open never fails the session. */
async function openAtStart($: EngineInterface, surface: RenderSurface | null): Promise<void> {
  if (surface === 'terminal') return
  if (!(await isInEditor($))) await openPane($, 'limits', false)
  // It may have joined meanwhile.
  if (await isInEditor($)) await closeLimits($)
}

async function isInEditor($: EngineInterface): Promise<boolean> {
  return (await $.session.surfaces()).includes('vscode')
}

export async function startNavigation($: EngineInterface, surface: RenderSurface | null): Promise<void> {
  await $.command.register({
    name: COMMAND,
    description: wordsIn((await syncSettings($)).language).commandAbout,
    argumentHint: '[stats | settings | language <code>]',
  })
  $.clock.every(TICK_MS, () => void saveBand($).catch(() => undefined))
  void openAtStart($, surface).catch(() => undefined)
}

/** The limits in VS Code, which draw themselves in the band, and `/limits [stats | settings | language <code>]` everywhere. */
export const registerNavigation = (on: On): void => {
  // VS Code may join after the session began.
  on('session.attach', { surface: 'vscode' }, ($, e, next) => {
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
    if (pane === 'limits' && (await isInEditor($))) return { text: words.inBand }
    const isPlaced = await openPane($, pane, true)

    return { text: isPlaced ? words.opened : words.noRoom }
  })

  registerBandOrder(on)
}
