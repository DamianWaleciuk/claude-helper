import type { Elements, RenderElement, RenderSurface } from 'claude-code'

import { textWidth } from '../../../shared/text-width'
import { barRuns } from './bar'
import { COLUMN_GAP, layoutOf } from './layout'
import type { Look } from './look'
import type { Meter } from './meters'
import { smallText } from './small-text'

type Parts = Pick<Elements['terminal'], 'Box' | 'Text'> & Partial<Pick<Elements['vscode'], 'Svg'>>

export type MetersRowProps = {
  list: readonly Meter[]
  look: Look
  /** Said while there is nothing to show. */
  waiting: string
  columns: number
  canStack: boolean
  surface: RenderSurface
}

/** The bars, as the panel and the preview in the settings show them. */
export function drawMeters(parts: Parts, { list, look, waiting, columns, canStack, surface }: MetersRowProps): RenderElement {
  const { Box, Text } = parts
  // On the terminal's grid a width is whole cells.
  const isWhole = surface === 'terminal'
  const { isStacked, cells, isShort, hasDetails, labelWidth } = layoutOf(list, columns, canStack, look)

  return (
    <Box
      flexDirection={isStacked ? 'column' : 'row'}
      flexWrap="nowrap"
      overflow="hidden"
      columnGap={COLUMN_GAP}
      rowGap={isWhole ? 0 : 'xs'}
    >
      {list.length === 0 && <Text dimColor>{waiting}</Text>}
      {list.map(m => (
        <Box columnGap={1} alignItems="flex-start" flexWrap="nowrap" flexShrink={0}>
          <Box flexShrink={0} {...(isStacked ? { width: labelWidth } : {})}>
            <Text wrap="truncate-end">{isShort ? m.short : m.label}</Text>
          </Box>
          <Box
            flexDirection="column"
            flexWrap="nowrap"
            flexShrink={0}
            alignItems="center"
            width={Math.max(m.percent === null ? 0 : cells, hasDetails ? textWidth(m.detail) : 0)}
          >
            {m.percent !== null && (
              <Box mono flexWrap="nowrap" flexShrink={0}>
                {barRuns({ percent: m.percent, level: m.level, marker: m.marker, cells, ...look }, isWhole).map(run => (
                  <Box width={run.width} height={1} flexShrink={0} flexWrap="nowrap" alignItems="center" backgroundColor={run.paint.ground}>
                    {run.parts.map(part => (
                      <Box
                        width={part.width}
                        flexShrink={0}
                        flexWrap="nowrap"
                        justifyContent="center"
                        {...(part.kind === 'line' && !isWhole ? { height: 1, backgroundColor: run.paint.ink } : {})}
                      >
                        {(part.kind === 'label' || (part.kind === 'line' && isWhole)) && <Text bold color={run.paint.ink}>{part.text}</Text>}
                      </Box>
                    ))}
                  </Box>
                ))}
              </Box>
            )}
            {hasDetails && m.detail !== '' && smallText(parts, surface, m.detail)}
          </Box>
        </Box>
      ))}
    </Box>
  )
}
