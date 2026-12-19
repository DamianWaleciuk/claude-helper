import { textWidth } from '../../../shared/text-width'
import { BAR_MIN } from '../constants'
import type { Look } from './look'
import type { Meter } from './meters'

export const COLUMN_GAP = 2

export type Layout = {
  /** One under the other, the bars in line: only in a narrow column beside the chat. */
  isStacked: boolean
  cells: number
  isShort: boolean
  hasDetails: boolean
  /** Cells for each label while stacked. */
  labelWidth: number
}

/**
 * The bars on one line, each detail centred under its bar: the bars narrow first,
 * then the labels are shortened, then the details go. `canStack` allows a row for
 * each bar where no line fits whole.
 */
export const layoutOf = (list: readonly Meter[], columns: number, canStack: boolean, look: Look): Layout => {
  const labelWidth = Math.max(0, ...list.map(m => textWidth(look.isShort ? m.short : m.label)))
  const widthOf = (cells: number, isShort: boolean, hasDetails: boolean) =>
    list.reduce((sum, m) => {
      const under = hasDetails ? textWidth(m.detail) : 0
      return sum + textWidth(isShort ? m.short : m.label) + 1 + Math.max(cells, under)
    }, COLUMN_GAP * (list.length - 1))

  for (const [isShort, hasDetails] of [[look.isShort, true], [true, true]] as const)
    for (let cells = look.maxCells; cells >= BAR_MIN; cells -= 1)
      if (widthOf(cells, isShort, hasDetails) <= columns) return { isStacked: false, cells, isShort, hasDetails, labelWidth }
  if (canStack) {
    const cells = Math.min(look.maxCells, Math.max(BAR_MIN, Math.floor(columns - labelWidth - 1)))
    return { isStacked: true, cells, isShort: look.isShort, hasDetails: true, labelWidth }
  }
  let cells = look.maxCells
  while (cells > BAR_MIN && widthOf(cells, true, false) > columns) cells -= 1
  return { isStacked: false, cells, isShort: true, hasDetails: false, labelWidth }
}
