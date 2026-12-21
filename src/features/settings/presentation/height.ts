import { RULE_HEIGHT } from '../../../shared/card'
import { textWidth } from '../../../shared/text-width'
import type { Row, Section } from './sections'

/** Between the name of a row and its buttons, and between the buttons. */
export const TITLE_GAP = 2
export const CHOICE_GAP = 1
export const SWATCH_WIDTH = 2
/** Above and under the line between two rows of the apps, and between two rows of the terminal. */
export const ROW_GAP = { app: 0.25, terminal: 1 }

/** Lines of text a line of buttons takes with its margins, what its frame adds to the label, how wide a letter is next to a cell, and the line between two rows. */
const APP = { button: 1.45, frame: 2.6, letter: 0.85, rule: RULE_HEIGHT }
const TERMINAL = { button: 1, frame: 4, letter: 1 }
const TICK = textWidth('✓ ')
/** Where the editor does not tell its width yet. */
const USUAL_COLUMNS = 80

export const titleWidthOf = (rows: readonly Row[]): number => Math.max(0, ...rows.map(row => textWidth(row.title)))

/** Lines the buttons of a row are in, with room for every tick there can be, so that a press moves nothing. */
const linesOf = ({ kind, choices, note, link }: Row, columns: number, { frame, letter }: typeof APP | typeof TERMINAL): number => {
  const widths = choices.map((one, i) =>
    (textWidth(one.label) + (kind === 'many' || (kind === 'one' && i === 0) ? TICK : 0)) * letter + frame + (one.swatch === undefined ? 0 : SWATCH_WIDTH + CHOICE_GAP))
  if (note !== undefined) widths.push(textWidth(note) * letter)
  if (link !== undefined) widths.push(textWidth(link.label) * letter)
  let lines = 1
  let used = 0
  for (const width of widths) {
    if (used > 0 && used + CHOICE_GAP + width > columns) {
      lines += 1
      used = width
    } else used += (used > 0 ? CHOICE_GAP : 0) + width
  }
  return lines
}

/** Lines the tallest group takes: all get as many, so that the pane stays as it is from one to another. */
export const heightOf = (sections: readonly Section[], bodyColumns: number, isTerminal: boolean): number => {
  const sizes = isTerminal ? TERMINAL : APP
  const between = isTerminal ? ROW_GAP.terminal : 2 * ROW_GAP.app + APP.rule
  const heights = sections.map(({ rows }) => {
    const columns = (bodyColumns || USUAL_COLUMNS) - titleWidthOf(rows) - TITLE_GAP
    return rows.reduce((sum, row) => sum + linesOf(row, columns, sizes) * sizes.button, 0) + Math.max(0, rows.length - 1) * between
  })
  return Math.round(Math.max(0, ...heights) * 100) / 100
}
