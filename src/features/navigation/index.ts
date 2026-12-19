import type { EngineInterface, On, RenderSurface } from 'claude-code'

import { wordsIn } from '../../shared/i18n'
import { LANGUAGE_CODES, readLanguage } from '../../shared/i18n/languages'
import { openPane, openTabs, retitlePanes } from '../../shared/panes'
import type { PaneName } from '../../shared/panes'
import { changeSettings, syncSettings } from '../../shared/settings/state'

const COMMAND = 'limits'

/** Opens what stays on screen, which the terminal has under its prompt. A pane that fails to open never fails the session. */
async function openAtStart($: EngineInterface, surface: RenderSurface | null): Promise<void> {
  if (surface === 'terminal') return
  const surfaces = await $.session.surfaces()
  // In VS Code the panes are tabs of one panel. Elsewhere each would take room of its own.
  await (surfaces.includes('vscode') ? openTabs($) : openPane($, 'limits', false))
}

export async function startNavigation($: EngineInterface, surface: RenderSurface | null): Promise<void> {
  await $.command.register({
    name: COMMAND,
    description: wordsIn((await syncSettings($)).language).commandAbout,
    argumentHint: '[stats | settings | language <code>]',
  })
  void openAtStart($, surface).catch(() => undefined)
}

/** The tabs of VS Code, and `/limits [stats | settings | language <code>]` everywhere. */
export const registerNavigation = (on: On): void => {
  // VS Code may join after the session began.
  on('session.attach', { surface: 'vscode' }, ($, e, next) => {
    void openTabs($).catch(() => undefined)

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
    const isPlaced = await openPane($, pane, true)
    const words = wordsIn((await syncSettings($)).language)

    return { text: isPlaced ? words.opened : words.noRoom }
  })
}
