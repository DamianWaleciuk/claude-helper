import type { Elements, RenderElement, RenderSurface } from 'claude-code'

import { textWidth } from '../../../shared/text-width'
import { barPicture, barRuns } from './bar'
import type { Bar } from './bar'
import { COLUMN_GAP, layoutOf, nameOf, widthAbove } from './layout'
import type { Look } from './look'
import type { Meter } from './meters'
import { smallText } from './small-text'

/** Letters can be wider than the cells they are counted in, and `1h 10m` would break in two with room beside it. */
const HARD_SPACE = '\u00a0'

type Parts = Pick<Elements['terminal'], 'Box' | 'Text'> & Partial<Pick<Elements['vscode'], 'Svg'>>

export type MetersRowProps = {
  list: readonly Meter[]
  look: Look
  /** Said while there is nothing to show. */
  waiting: string
  columns: number
  canStack: boolean
  /** The room left over goes between the bars, where they were narrowed to fit. */
  isSpread?: boolean
  surface: RenderSurface
}

/** One bar: cells in the terminal, a picture everywhere else. */
function drawBar({ Box, Text, Svg }: Parts, isTerminal: boolean, name: string, bar: Bar): RenderElement {
  if (!isTerminal && Svg !== undefined) return <Svg {...barPicture(bar)} alt={`${name}: ${bar.isRemaining ? Math.max(0, 100 - bar.percent) : bar.percent}%`} />
  return (
    <Box flexWrap="nowrap" flexShrink={0}>
      {barRuns(bar).flatMap(({ paint, parts }) => parts.map(part => (
        <Text bold color={part.ink} backgroundColor={paint.ground}>{part.text}</Text>
      )))}
    </Box>
  )
}

/** The bars, as the panel and the preview in the settings show them. */
export function drawMeters(parts: Parts, { list, look, waiting, columns, canStack, isSpread = false, surface }: MetersRowProps): RenderElement {
  const { Box, Text } = parts
  // On the terminal's grid a width is whole cells.
  const isWhole = surface === 'terminal'
  const { names, cells, labelWidth } = layoutOf(list, columns, canStack, look)
  const isStacked = names === 'stacked'
  const isGrid = names === 'grid'
  const isAbove = names === 'above' || isGrid

  const reading = (m: Meter): RenderElement => (
    <Box
      flexDirection="column"
      flexWrap="nowrap"
      flexShrink={0}
      alignItems="center"
      {...(isAbove ? { width: isGrid ? cells : widthAbove(m, cells, look) } : m.percent === null ? {} : { width: Math.max(cells, textWidth(m.detail)) })}
    >
      {isAbove && <Text wrap="truncate-end">{nameOf(m, look)}</Text>}
      {m.percent !== null && drawBar(parts, isWhole, nameOf(m, look), { percent: m.percent, heat: m.heat, marker: m.marker, cells, ...look })}
      {/* Small under a bar; alone it stands where the bar would. */}
      {m.detail !== '' && (m.percent === null ? <Text tabular>{m.detail.replaceAll(' ', HARD_SPACE)}</Text> : smallText(parts, surface, m.detail))}
    </Box>
  )

  return (
    <Box
      flexDirection={isStacked ? 'column' : 'row'}
      flexWrap={isGrid ? 'wrap' : 'nowrap'}
      overflow="hidden"
      columnGap={COLUMN_GAP}
      {...(isSpread && !isStacked && !isGrid && cells < look.maxCells ? { flexGrow: 1, justifyContent: 'space-between' } : {})}
      rowGap={isWhole ? 0 : 'xs'}
    >
      {list.length === 0 && <Text dimColor>{waiting}</Text>}
      {list.map(m => isAbove ? reading(m) : (
        <Box columnGap={1} alignItems="flex-start" flexWrap="nowrap" flexShrink={0}>
          <Box flexShrink={0} {...(isStacked ? { width: labelWidth } : {})}>
            <Text wrap="truncate-end">{nameOf(m, look)}</Text>
          </Box>
          {reading(m)}
        </Box>
      ))}
    </Box>
  )
}
