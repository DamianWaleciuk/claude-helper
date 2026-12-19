import { textWidth } from '../../../shared/text-width'
import { BAR_MIN } from '../constants'
import type { Look } from './look'
import type { Meter } from './meters'

export const COLUMN_GAP = 2

export const nameOf = (m: Meter, { isShort }: Look): string => (isShort ? m.short : m.label)

export type Layout = {
  /**
   * `beside`: one line, each name before its bar. `above`: one line, the names over the bars.
   * `stacked`: a row for each bar, the bars in line. `grid`: as `above`, in as many rows as it takes.
   */
  names: 'beside' | 'above' | 'stacked' | 'grid'
  cells: number
  /** Cells for each name while stacked. */
  labelWidth: number
}

/** How wide a meter is with its name over the bar. */
export const widthAbove = (m: Meter, cells: number, look: Look): number =>
  Math.max(textWidth(nameOf(m, look)), textWidth(m.detail), m.percent === null ? 0 : cells)

/**
 * The bars on one line, each detail centred under its bar: the bars narrow first,
 * then the names go over them, then the bars take more rows. No name is cut.
 * `canStack` allows a row for each bar where no line fits whole, as does a window too narrow for two side by side.
 */
export const layoutOf = (list: readonly Meter[], columns: number, canStack: boolean, look: Look): Layout => {
  const labelWidth = Math.max(0, ...list.map(m => textWidth(nameOf(m, look))))
  const widthBeside = (m: Meter, cells: number) =>
    textWidth(nameOf(m, look)) + 1 + Math.max(m.percent === null ? 0 : cells, textWidth(m.detail))

  for (const [names, widthOf] of [['beside', widthBeside], ['above', widthAbove]] as const)
    for (let cells = look.maxCells; cells >= BAR_MIN; cells -= 1)
      if (list.reduce((sum, m) => sum + widthOf(m, cells, look), COLUMN_GAP * (list.length - 1)) <= columns)
        return { names, cells, labelWidth }

  // As many in a row as fit at the narrowest, and the row shared out between them.
  const narrowest = Math.max(...list.map(m => widthAbove(m, BAR_MIN, look)))
  const perRow = Math.floor((columns + COLUMN_GAP) / (narrowest + COLUMN_GAP))
  // One in a row is lower with its name beside it.
  if (canStack || perRow < 2) return { names: 'stacked', cells: Math.min(look.maxCells, Math.max(BAR_MIN, Math.floor(columns - labelWidth - 1))), labelWidth }
  const share = Math.floor((columns + COLUMN_GAP) / perRow) - COLUMN_GAP
  return { names: 'grid', cells: Math.min(Math.max(narrowest, look.maxCells), share), labelWidth }
}
