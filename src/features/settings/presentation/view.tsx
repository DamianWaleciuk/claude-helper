import type { On } from 'claude-code'

import { drawCard, drawRule, insideOf } from '../../../shared/card'
import { wordsIn } from '../../../shared/i18n'
import { PANES, retitlePanes } from '../../../shared/panes'
import { changeSettings, readSettings } from '../../../shared/settings/state'
import { readBand } from '../../../shared/band'
import { PLUGIN } from '../../../shared/plugin'
import { drawMeters, readUsage, readView } from '../../usage/api'
import { readClaude, setClaude, setCompactWindow } from '../infrastructure/claude'
import { chooseSection, readSection } from '../infrastructure/section'
import { claudeSection } from './claude-section'
import { CHOICE_GAP, heightOf, ROW_GAP, SWATCH_WIDTH, TITLE_GAP, titleWidthOf } from './height'
import { labelOf, sectionsOf } from './sections'
import type { Choice, Row, Section } from './sections'

/** Between the tabs, and the room for the mark under the open one, in lines of text. */
const TABS_GAP = 3
const MARK_HEIGHT = 0.12

/** The pane of the settings, which are shared by every window, with the bars as they look now. */
export const registerSettings = (on: On): void => {
  on('ui.render', { component: 'Pane', requestId: PANES.settings }, async ($, e) => {
    const settings = await readSettings($)
    const words = wordsIn(settings.language)
    const view = await readView($, e.props.view.agentId)
    const isTerminal = e.surface === 'terminal'
    const parts = $.ui.resolve(e)
    const { Box, Button, Link, Text } = parts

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

    const drawRow = ({ title, kind, choices, note, link }: Row, titleWidth: number) => (
      <Box flexWrap="nowrap" columnGap={TITLE_GAP}>
        <Box width={titleWidth} flexShrink={0} paddingTop={isTerminal ? 0 : 0.25}><Text dimColor>{title}</Text></Box>
        <Box flexWrap="wrap" flexShrink={1} alignItems="center" columnGap={CHOICE_GAP}>
          {choices.map(one => (
            <Box flexWrap="nowrap" flexShrink={0} alignItems="center" columnGap={CHOICE_GAP}>
              {one.swatch !== undefined && <Box width={SWATCH_WIDTH} height={isTerminal ? 1 : 0.7} flexShrink={0} backgroundColor={one.swatch} />}
              <Button key={one.key} label={labelOf(kind, one)} dimColor={!one.isChosen} onPress={() => choose(one)} />
            </Box>
          ))}
          {note !== undefined && <Text dimColor>{note}</Text>}
          {link !== undefined && <Link href={link.href} label={link.label} />}
        </Box>
      </Box>
    )
    /** The groups as tabs, the open one with a mark in the colour of the bars. */
    const drawTabs = (sections: readonly Section[], openId: Section['id'] | undefined) => {
      const drawTab = ({ id, title }: Section) => {
        const isOpen = id === openId
        const key = `section-${id}`
        if (e.surface !== 'vscode') return <Button key={key} label={title} {...(isOpen ? { variant: 'primary' } : { dimColor: true })} onPress={() => chooseSection($, id)} />
        // Headings: VS Code gives every button a frame or an underline, and no other size of text.
        const { Markdown } = $.ui.resolve(e)
        return isOpen
          ? <Markdown key={key} text={`### ${title}`} />
          : <Markdown key={key} text={`### [${title}](https://${id}.invalid)`} onLinkPress={() => chooseSection($, id)} />
      }
      if (isTerminal) return <Box flexWrap="wrap" columnGap={1}>{sections.map(drawTab)}</Box>
      return (
        <Box flexDirection="column">
          <Box flexWrap="wrap" columnGap={TABS_GAP}>
            {sections.map(one => (
              <Box flexDirection="column" flexShrink={0} rowGap={0.25}>
                {drawTab(one)}
                <Box height={MARK_HEIGHT} {...(one.id === openId ? { backgroundColor: view.look.palette.ok.used.ground } : {})} />
              </Box>
            ))}
          </Box>
          {drawRule(parts)}
        </Box>
      )
    }

    const claude = claudeSection(await readClaude($), context ?? { window: 0, compactAt: null }, words)
    const around = { hasModels: models.length > 0, isInApp: !isTerminal, band: await readBand($), plugin: PLUGIN }
    const sections = [...sectionsOf(settings, words, around), ...(claude.rows.length > 0 ? [claude] : [])]
    const chosen = await readSection($)
    const shown = sections.find(({ id }) => id === chosen) ?? sections[0]
    const rows = shown?.rows ?? []
    const titleWidth = titleWidthOf(rows)

    // One group at a time: an app scrolls the pane as a whole, and the bars on top are to stay in sight.
    return (
      <Box flexDirection="column" rowGap={isTerminal ? 1 : 0.5}>
        {drawCard(parts, isTerminal, undefined, drawMeters(parts, {
          list: view.list,
          look: view.look,
          waiting: words.waiting,
          columns: insideOf(e.props.bodyColumns, isTerminal, false),
          canStack: e.props.placement === 'dock',
          surface: e.surface,
        }))}
        {drawTabs(sections, shown?.id)}
        <Box flexDirection="column" flexShrink={1} {...(isTerminal ? { overflowY: 'scroll' } : {})}>
          <Box
            key="rows"
            flexDirection="column"
            flexShrink={0}
            rowGap={isTerminal ? ROW_GAP.terminal : ROW_GAP.app}
            minHeight={heightOf(sections, e.props.bodyColumns, isTerminal)}
          >
            {rows.flatMap((row, i) => [
              ...(i > 0 && !isTerminal ? [drawRule(parts)] : []),
              drawRow(row, titleWidth),
            ])}
          </Box>
        </Box>
      </Box>
    )
  })
}
