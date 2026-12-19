import type { Elements, RenderChildren, RenderElement } from 'claude-code'

import { RULE } from './theme/colors'

/** What the frame takes of the width, and the columns from which cards stand in two columns. */
const FRAME_WIDTH = 4
const TWO_COLUMNS_FROM = 120
const COLUMN_GAP = 2

type Parts = Pick<Elements['terminal'], 'Box' | 'Text'>

/** A group in a frame; in the terminal, where rows are few, under its title alone. */
export function drawCard({ Box, Text }: Parts, isTerminal: boolean, title: RenderChildren, content: RenderChildren): RenderElement {
  return (
    <Box
      flexDirection="column"
      rowGap={isTerminal ? 0 : 0.5}
      {...(isTerminal ? {} : { borderStyle: 'round', borderColor: RULE, paddingX: 1, paddingY: 0.5 })}
    >
      {typeof title === 'string' ? <Text bold>{title}</Text> : title}
      {content}
    </Box>
  )
}

/** Cards in two columns where there is room, else one under the other. */
export function drawColumns({ Box }: Parts, isWide: boolean, left: readonly RenderElement[], right: readonly RenderElement[]): RenderElement {
  return (
    <Box flexWrap="nowrap" columnGap={COLUMN_GAP} alignItems="flex-start">
      {(isWide ? [left, right] : [[...left, ...right]]).map(some => (
        <Box flexDirection="column" rowGap={1} flexShrink={1} width={isWide ? '50%' : '100%'}>
          {some}
        </Box>
      ))}
    </Box>
  )
}

export const isWideFor = (columns: number): boolean => columns >= TWO_COLUMNS_FROM

/** The columns inside a card: of the whole width, or of one of the two columns. */
export const insideOf = (columns: number, isTerminal: boolean, isHalf: boolean): number =>
  Math.floor(isHalf ? (columns - COLUMN_GAP) / 2 : columns) - (isTerminal ? 0 : FRAME_WIDTH)
