import type { EngineInterface, On, RenderSurface } from 'claude-code'

import { wordsIn } from '../../shared/i18n'
import { LANGUAGE_CODES, readLanguage } from '../../shared/i18n/languages'
import { openPane, openTabs, placeLimits, retitlePanes } from '../../shared/panes'
import type { PaneName } from '../../shared/panes'
import { changeSettings, syncSettings } from '../../shared/settings/state'
import { saveBand } from './infrastructure/band'
import { registerBandOrder } from './presentation/band-order'

const COMMAND = 'limits'
const TICK_MS = 2_000

/** Opens what stays on screen, which the terminal has under its prompt. A pane that fails to open never fails the session. */
async function openAtStart($: EngineInterface, surface: RenderSurface | null): Promise<void> {
  if (surface === 'terminal') return
  const surfaces = await $.session.surfaces()
  await (surfaces.includes('vscode') ? openInEditor($) : openPane($, 'limits', false))
}

/** In VS Code the limits are in the band, or all panes are tabs of one panel. */
async function openInEditor($: EngineInterface): Promise<void> {
  const { place } = await syncSettings($)
  await (place === 'tab' ? openTabs($) : placeLimits($, place))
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

/** The place of the limits in VS Code, and `/limits [stats | settings | language <code>]` everywhere. */
export const registerNavigation = (on: On): void => {
  // VS Code may join after the session began.
  on('session.attach', { surface: 'vscode' }, ($, e, next) => {
    void openInEditor($).catch(() => undefined)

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
    const { language, place } = await syncSettings($)
    const words = wordsIn(language)
    const isInBand = place === 'band' && (await $.session.surfaces()).includes('vscode')
    if (pane === 'limits' && isInBand) return { text: words.inBand }
    const isPlaced = await openPane($, pane, true)

    return { text: isPlaced ? words.opened : words.noRoom }
  })

  registerBandOrder(on)
}
