import type { Paint, Palette } from '../../../shared/theme/colors'
import type { Level } from '../domain/usage'

/** What stands on a stretch of the bar; widths are in cells. */
export type Part = { kind: 'space' | 'label' | 'line'; text: string; width: number }
/** A stretch of one ground. A bar has two at most: what is used, and the rest. */
export type Run = { paint: Paint; width: number; parts: Part[] }

export type Bar = {
  percent: number
  level: Level
  /** Where auto-compact starts, as a percentage of the bar. */
  marker: number | null
  cells: number
  palette: Palette
  /** Tells what is left instead: the bar empties. */
  isRemaining: boolean
}

/** `%` is wider than a digit in the font of the apps. */
const PERCENT_SIGN = 1.6
/** The line at auto-compact; in the terminal it is a whole cell with a thin line in it. */
const LINE = 0.25

/**
 * One bar with the percentage in its very middle and a thin line at auto-compact,
 * as neighbouring stretches: VS Code draws nothing on top of a box. A digit takes
 * the ink of the ground it stands on. With `isWhole`, for the terminal, all widths
 * are whole cells, and the bar is a cell shorter where the middle asks for it.
 */
export const barRuns = ({ percent: used, level, marker: usedAt, cells, palette, isRemaining }: Bar, isWhole: boolean): Run[] => {
  const percent = isRemaining ? Math.max(0, 100 - used) : used
  const marker = usedAt !== null && isRemaining ? 100 - usedAt : usedAt
  const letters = [...`${percent}%`].map(text => ({ text, width: text === '%' && !isWhole ? PERCENT_SIGN : 1 }))
  const label = letters.reduce((sum, { width }) => sum + width, 0)
  const total = isWhole ? cells - ((cells - label) % 2) : cells
  const place = (share: number) => {
    const at = (Math.min(100, Math.max(0, share)) / 100) * total
    return isWhole ? Math.round(at) : at
  }
  const labelStart = (total - label) / 2
  const labelEnd = labelStart + label
  const filled = place(percent)

  const runs: Run[] = []
  const push = (part: Part, at: number) => {
    const paint = at + part.width / 2 < filled ? palette[level] : palette.track
    const last = runs.at(-1)
    if (last?.paint !== paint) {
      runs.push({ paint, width: part.width, parts: [part] })
      return
    }
    last.width += part.width
    const before = last.parts.at(-1)
    if (before?.kind === part.kind && part.kind !== 'line') {
      before.text += part.text
      before.width += part.width
    } else last.parts.push(part)
  }
  const pushSpace = (from: number, to: number) => {
    const cut = Math.min(to, Math.max(from, filled))
    if (cut > from) push({ kind: 'space', text: '', width: cut - from }, from)
    if (to > cut) push({ kind: 'space', text: '', width: to - cut }, cut)
  }

  const line = isWhole ? 1 : LINE
  let mark: number | null = null
  if (marker !== null) {
    mark = Math.min(total - line, place(marker))
    // Never through the digits: at the nearer end of the percentage instead.
    if (mark + line > labelStart && mark < labelEnd)
      mark = mark + line / 2 < total / 2 ? labelStart - line : labelEnd
  }
  const pushSide = (from: number, to: number) => {
    if (mark === null || mark < from || mark >= to) {
      pushSpace(from, to)
      return
    }
    pushSpace(from, mark)
    push({ kind: 'line', text: '│', width: line }, mark)
    pushSpace(mark + line, to)
  }

  pushSide(0, labelStart)
  let at = labelStart
  for (const letter of letters) {
    push({ kind: 'label', ...letter }, at)
    at += letter.width
  }
  pushSide(labelEnd, total)
  return runs
}
