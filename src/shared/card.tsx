import type { Elements, RenderChildren, RenderElement } from 'claude-code'

import { RULE } from './theme/colors'

/** What the frame takes of the width, and the columns from which cards stand in two columns. */
const FRAME_WIDTH = 4
const TWO_COLUMNS_FROM = 120
const COLUMN_GAP = 2
/** Room for the line alone, in lines of text. */
export const RULE_HEIGHT = 0.12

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

/**
 * A thin line across, for the apps: the terminal has none thinner than a row.
 * It is the top border of a box cut off under it and at both ends, as a border is as thick everywhere:
 * a height is a share of a line of text, which came out as one pixel here and two there.
 */
export function drawRule({ Box }: Pick<Parts, 'Box'>): RenderElement {
  return (
    <Box height={RULE_HEIGHT} flexShrink={0} flexWrap="nowrap" justifyContent="center" overflow="hidden">
      <Box width="110%" height={1} flexShrink={0} borderStyle="single" borderColor={RULE} />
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
