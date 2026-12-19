import type { On } from 'claude-code'

import { drawCard, drawColumns, insideOf, isWideFor } from '../../../shared/card'
import { wordsIn } from '../../../shared/i18n'
import { PANES, retitlePanes } from '../../../shared/panes'
import { changeSettings, readSettings } from '../../../shared/settings/state'
import { textWidth } from '../../../shared/text-width'
import { PLUGIN, readBand } from '../../navigation/api'
import { drawMeters, readUsage, readView } from '../../usage/api'
import { readClaude, setClaude, setCompactWindow } from '../infrastructure/claude'
import { claudeSection } from './claude-section'
import { sectionsOf, signOf } from './sections'
import type { Choice, Row, Section } from './sections'

/** These stand beside the rest where there is room. */
const RIGHT: readonly Section['id'][] = ['look', 'claude']

/** The pane of the settings, which are shared by every window, with the bars as they look now. */
export const registerSettings = (on: On): void => {
  on('ui.render', { component: 'Pane', requestId: PANES.settings }, async ($, e) => {
    const settings = await readSettings($)
    const words = wordsIn(settings.language)
    const view = await readView($, e.props.view.agentId)
    const isTerminal = e.surface === 'terminal'
    const parts = $.ui.resolve(e)
    const { Box, Button, Text } = parts

    const { models, context } = await readUsage($)

    const choose = async ({ target }: Choice) => {
      if (target.of === 'window') return setCompactWindow($, target.tokens)
      if (target.of === 'claude') {
        const refusal = await setClaude($, target.key, target.value)
        if (refusal !== undefined) $.ui.toast(refusal)
        return
      }
      const { language } = await changeSettings($, target.change)
      if (language !== settings.language) await retitlePanes($)
    }

    const drawRow = ({ title, kind, choices, note }: Row, titleWidth: number) => (
      <Box flexWrap="nowrap" columnGap={2}>
        <Box width={titleWidth} flexShrink={0}><Text dimColor>{title}</Text></Box>
        <Box flexWrap="wrap" flexShrink={1} columnGap={2}>
          {choices.map(one => (
            <Box flexWrap="nowrap" flexShrink={0} alignItems="center" columnGap={1}>
              {one.swatch !== undefined && <Box width={2} height={isTerminal ? 1 : 0.7} flexShrink={0} backgroundColor={one.swatch} />}
              <Button key={one.key} plain label={`${signOf(kind, one.isChosen)}${one.label}`} dimColor={!one.isChosen} onPress={() => choose(one)} />
            </Box>
          ))}
          {note !== undefined && <Text dimColor>{note}</Text>}
        </Box>
      </Box>
    )
    const drawSection = ({ title, rows }: Section) => {
      const titleWidth = Math.max(...rows.map(row => textWidth(row.title)))
      return drawCard(parts, isTerminal, title, rows.map(row => drawRow(row, titleWidth)))
    }

    const claude = claudeSection(await readClaude($), context ?? { window: 0, compactAt: null }, words)
    const around = { hasModels: models.length > 0, isEditor: e.surface === 'vscode', band: await readBand($), plugin: PLUGIN }
    const sections = [...sectionsOf(settings, words, around), ...(claude.rows.length > 0 ? [claude] : [])]
    const isRight = ({ id }: Section) => RIGHT.includes(id)
    const isWide = isWideFor(e.props.bodyColumns)

    return (
      <Box flexDirection="column" rowGap={1}>
        {isWide
          ? drawColumns(parts, true, sections.filter(one => !isRight(one)).map(drawSection), sections.filter(isRight).map(drawSection))
          : drawColumns(parts, false, sections.map(drawSection), [])}
        {drawCard(parts, isTerminal, words.preview, drawMeters(parts, {
          list: view.list,
          look: view.look,
          waiting: words.waiting,
          columns: insideOf(e.props.bodyColumns, isTerminal, false),
          canStack: e.props.placement === 'dock',
          surface: e.surface,
        }))}
      </Box>
    )
  })
}
