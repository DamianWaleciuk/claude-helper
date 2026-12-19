import { textWidth } from '../../../shared/text-width'
import { BAR_MIN } from '../constants'
import { barRuns } from './bar'
import type { Look } from './look'
import type { Meter } from './meters'

const SEPARATOR = ' │ '

const rgb = (hex: string) => [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16)).join(';')
const style = (text: string, ink: string, ground?: string) =>
  `\x1b[38;2;${rgb(ink)}${ground === undefined ? '' : `;48;2;${rgb(ground)}`}m${text}\x1b[39;49m`
const width = (text: string) => textWidth(text.replace(/\x1b\[[\d;]+m/g, ''))

/** One row as full as `columns` let it be: the bars narrow first, then the labels, then the bars go. */
export const terminalLine = (list: readonly Meter[], columns: number, look: Look): string => {
  const value = ({ percent, level, marker }: Meter, cells: number) => {
    if (percent === null) return ''
    if (cells === 0) return style(`${look.isRemaining ? Math.max(0, 100 - percent) : percent}%`, look.palette[level].ground)
    return barRuns({ percent, level, marker, cells, ...look }, true)
      .map(({ parts, paint }) => {
        const text = parts.map(part => part.text || ' '.repeat(part.width)).join('')
        return style(text, paint.ink, paint.ground)
      })
      .join('')
  }
  const draw = (cells: number, isShort: boolean) =>
    list
      .map(m => [isShort ? m.short : m.label, value(m, cells), m.detail].filter(Boolean).join(' '))
      .join(SEPARATOR)
  for (const isShort of look.isShort ? [true] : [false, true]) {
    for (let cells = look.maxCells; cells >= BAR_MIN; cells -= 1) {
      const row = draw(cells, isShort)
      if (width(row) <= columns) return row
    }
  }
  const plain = draw(0, look.isShort)
  return width(plain) <= columns ? plain : draw(0, true)
}
