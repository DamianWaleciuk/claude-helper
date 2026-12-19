import type { On, RenderChildren } from 'claude-code'

import { wordsIn } from '../../../shared/i18n'
import { PANES, placeLimits, retitlePanes } from '../../../shared/panes'
import { changeSettings, readSettings } from '../../../shared/settings/state'
import { textWidth } from '../../../shared/text-width'
import { PLUGIN, readBand } from '../../navigation/api'
import { drawMeters, readUsage, readView } from '../../usage/api'
import { readClaude, setClaude, setCompactWindow } from '../infrastructure/claude'
import { claudeSection } from './claude-section'
import { sectionsOf, signOf } from './sections'
import type { Choice, Row, Section } from './sections'

/** From this many columns these stand beside the rest. */
const TWO_COLUMNS_FROM = 120
const RIGHT: readonly Section['id'][] = ['look', 'claude']
/** What the frame of a section takes of its width. */
const FRAME_WIDTH = 4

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
      if (target.of === 'place') {
        const { place } = await changeSettings($, () => ({ place: target.place }))
        return placeLimits($, place)
      }
      const { language } = await changeSettings($, target.change)
      if (language !== settings.language) await retitlePanes($)
    }

    /** A section in a frame; in the terminal, where rows are few, under its title alone. */
    const card = (title: string, content: RenderChildren) => (
      <Box
        flexDirection="column"
        rowGap={isTerminal ? 0 : 0.5}
        {...(isTerminal ? {} : { borderStyle: 'round', borderColor: 'promptBorder', paddingX: 1, paddingY: 0.5 })}
      >
        <Text bold>{title}</Text>
        {content}
      </Box>
    )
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
      return card(title, rows.map(row => drawRow(row, titleWidth)))
    }

    const claude = claudeSection(await readClaude($), context ?? { window: 0, compactAt: null }, words)
    const around = { hasModels: models.length > 0, isEditor: e.surface === 'vscode', band: await readBand($), plugin: PLUGIN }
    const sections = [...sectionsOf(settings, words, around), ...(claude.rows.length > 0 ? [claude] : [])]
    const isWide = e.props.bodyColumns >= TWO_COLUMNS_FROM
    const columns = isWide
      ? [sections.filter(({ id }) => !RIGHT.includes(id)), sections.filter(({ id }) => RIGHT.includes(id))]
      : [sections]

    return (
      <Box flexDirection="column" rowGap={1}>
        <Box flexWrap="nowrap" columnGap={2} alignItems="flex-start">
          {columns.map(some => (
            <Box flexDirection="column" rowGap={1} flexShrink={1} width={isWide ? '50%' : '100%'}>
              {some.map(drawSection)}
            </Box>
          ))}
        </Box>
        {card(words.preview, drawMeters(parts, {
          list: view.list,
          look: view.look,
          waiting: words.waiting,
          columns: e.props.bodyColumns - (isTerminal ? 0 : FRAME_WIDTH),
          canStack: e.props.placement === 'dock',
          surface: e.surface,
        }))}
      </Box>
    )
  })
}
