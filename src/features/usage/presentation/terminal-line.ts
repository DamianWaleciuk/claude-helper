import { levelOf } from '../domain/usage'
import type { Level } from '../domain/usage'
import { RESET_PREFIX } from './meters'
import type { Meter } from './meters'

const CELLS = 8
const SGR: Record<Level, number> = { success: 32, warning: 33, error: 31 }

const paint = (text: string, percent: number) => `\x1b[${SGR[levelOf(percent)]}m${text}\x1b[39m`
const bar = (percent: number) => {
  const full = Math.min(CELLS, Math.max(0, Math.round((percent / 100) * CELLS)))
  return '█'.repeat(full) + '░'.repeat(CELLS - full)
}
const width = (text: string) => text.replace(/\x1b\[\d+m/g, '').length

/** The fullest one-row form that fits `columns`. */
export const terminalLine = (list: Meter[], columns: number): string => {
  const draw = (hasBar: boolean, isShort: boolean) =>
    list
      .map(m => {
        const value =
          m.percent === null ? '' : paint(`${hasBar ? `${bar(m.percent)} ` : ''}${m.percent}%`, m.percent)
        const detail = isShort ? m.detail.replace(RESET_PREFIX, '↻') : m.detail
        return [isShort ? m.short : m.label, value, detail].filter(Boolean).join(' ')
      })
      .join(' │ ')
  const shortest = draw(false, true)
  return [draw(true, false), draw(false, false)].find(form => width(form) <= columns) ?? shortest
}
