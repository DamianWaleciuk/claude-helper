import type { On, RenderElement } from 'claude-code'

import { drawCard, drawColumns, insideOf, isWideFor } from '../../../shared/card'
import type { Words } from '../../../shared/i18n'
import { shareOfTokens, shortTokens } from '../../../shared/i18n/tokens'
import { PANES } from '../../../shared/panes'
import { readSettings } from '../../../shared/settings/state'
import { textWidth } from '../../../shared/text-width'
import { drawMeters, readContextView, readUsage } from '../../usage/api'
import { PARTS_NARROW } from '../constants'
import { shownItems } from '../domain/picture'
import type { ContextAdvice, ContextPart } from '../domain/picture'
import { readPicture } from '../infrastructure/state'

const PART_WORDS: Readonly<Record<ContextPart['id'], keyof Words>> = {
  messages: 'partMessages',
  toolResults: 'partToolResults',
  systemTools: 'partSystemTools',
  mcp: 'partMcp',
  skills: 'partSkills',
  memory: 'partMemory',
  agents: 'partAgents',
  system: 'partSystem',
}
const ADVICE_WORDS: Readonly<Record<ContextAdvice['kind'], keyof Words>> = {
  unusedServer: 'adviceServer',
  heavyTool: 'adviceTool',
  heavyMemory: 'adviceMemory',
}

export const registerContextView = (on: On): void => {
  on('ui.render', { component: 'Pane', requestId: PANES.context }, async ($, e) => {
    const { hasContextAdvice } = await readSettings($)
    const { words, look, list } = await readContextView($)
    const { context } = await readUsage($)
    const picture = await readPicture($)
    const parts = $.ui.resolve(e)
    const { Box, Text } = parts
    const isTerminal = e.surface === 'terminal'
    const isWide = isWideFor(e.props.bodyColumns)

    const advice = hasContextAdvice ? picture?.advice ?? null : null
    const items = picture && isWide ? shownItems(picture, advice !== null) : []
    const window = context?.window ?? 0
    const nameWidth = Math.max(0, ...(picture?.parts ?? []).map(part => textWidth(words[PART_WORDS[part.id]])))

    const bar = drawMeters(parts, {
      list,
      look,
      waiting: words.waiting,
      columns: insideOf(e.props.bodyColumns, isTerminal, isWide),
      canStack: false,
      surface: e.surface,
    })
    const rows = (picture?.parts ?? []).slice(0, isWide ? undefined : PARTS_NARROW).map((part): RenderElement => (
      <Box flexWrap="nowrap" columnGap={1}>
        <Box width={nameWidth} flexShrink={0}><Text wrap="truncate-end">{words[PART_WORDS[part.id]]}</Text></Box>
        <Text tabular dimColor>{shareOfTokens(part.tokens, window)}</Text>
      </Box>
    ))
    const largest = items.length === 0 ? null : (
      <Box flexDirection="column">
        {items.map(item => (
          <Box flexWrap="nowrap" columnGap={1}>
            <Box flexShrink={1}><Text wrap="truncate-end">{item.name}</Text></Box>
            <Text tabular dimColor>{shortTokens(item.tokens)}</Text>
          </Box>
        ))}
      </Box>
    )
    const advised = advice === null ? null : (
      <Text>{words[ADVICE_WORDS[advice.kind]].replace('{name}', () => advice.name).replace('{tokens}', () => shortTokens(advice.tokens))}</Text>
    )

    // Bar over the parts, in one frame: three frames of their own do not stand in the 14 lines of VS Code.
    // Narrow, all stands in the one card, the advice right under the bar, as 14 lines are all VS Code shows.
    const left = [drawCard(parts, isTerminal, undefined, <Box flexDirection="column">{bar}{isWide ? null : advised}{rows}</Box>)]
    const right = isWide
      ? [...(largest ? [drawCard(parts, isTerminal, words.largest, [largest, advised])] : advised ? [drawCard(parts, isTerminal, undefined, advised)] : [])]
      : []

    return drawColumns(parts, isWide, left, right)
  })
}
