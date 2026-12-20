import { COMPACT_LINE, toneAt } from '../../../shared/theme/colors'
import type { Paint, Palette } from '../../../shared/theme/colors'
import type { Heat } from '../domain/usage'

/** What stands on a stretch of the bar; widths are in cells. */
export type Part = { kind: 'space' | 'label' | 'line'; text: string; width: number; ink: string }
/** A stretch of one ground. A bar has two at most: what is used, and the rest. */
export type Run = { paint: Paint; width: number; parts: Part[] }

export type Bar = {
  percent: number
  heat: Heat
  /** Where auto-compact starts, as a percentage of the bar. */
  marker: number | null
  cells: number
  palette: Palette
  /** Tells what is left instead: the bar empties. */
  isRemaining: boolean
}

/** The percentage told, and the places of the fill and the line, as shares of the bar. */
const shares = ({ percent, marker, isRemaining }: Bar) => {
  const share = (value: number) => Math.min(100, Math.max(0, isRemaining ? 100 - value : value)) / 100
  return { told: isRemaining ? Math.max(0, 100 - percent) : percent, filled: share(percent), marked: marker === null ? null : share(marker) }
}

/** Where the line begins in the terminal, which has no half of a cell: never through the digits, at the nearer end of the percentage instead. */
const lineAt = (marked: number, line: number, total: number, labelStart: number, labelEnd: number) => {
  const at = Math.min(total - line, marked)
  if (at + line <= labelStart || at >= labelEnd) return at
  return at + line / 2 < total / 2 ? labelStart - line : labelEnd
}

/**
 * The bar for the terminal, in whole cells: the percentage in its very middle and
 * a thin line at auto-compact. A digit takes the ink of the ground it stands on,
 * and the bar is a cell shorter where the middle asks for it.
 */
export const barRuns = (bar: Bar): Run[] => {
  const { told, filled: share, marked } = shares(bar)
  const { cells } = bar
  const { used, rest } = toneAt(bar.palette, bar.heat)
  const label = `${told}%`
  const total = cells - ((cells - label.length) % 2)
  const filled = Math.round(share * total)
  const labelStart = (total - label.length) / 2
  const line = marked === null ? null : lineAt(Math.round(marked * total), 1, total, labelStart, labelStart + label.length)

  const runs: Run[] = []
  for (let at = 0; at < total; at += 1) {
    const paint = at < filled ? used : rest
    const letter = label[at - labelStart]
    const kind = letter !== undefined ? 'label' : at === line ? 'line' : 'space'
    const text = letter ?? (kind === 'line' ? '┃' : ' ')
    const ink = kind !== 'line' ? paint.ink : paint === used ? COMPACT_LINE.onUsed : COMPACT_LINE.onRest
    let run = runs.at(-1)
    if (run?.paint !== paint) runs.push((run = { paint, width: 0, parts: [] }))
    run.width += 1
    const last = run.parts.at(-1)
    if (last?.kind === kind) {
      last.text += text
      last.width += 1
    } else run.parts.push({ kind, text, width: 1, ink })
  }
  return runs
}

/** About the pixels of a character and of a line in the apps. */
const CELL = 7
const HEIGHT = 18
const CORNER = 5
/** With its edges. */
const LINE = 5
const EDGE = 1
/** What is left of the line over and under the digits, where it stands on them. */
const NOTCH = 4
const FONT = 12
const DIGIT = 7
const PERCENT_SIGN = 11
const BASELINE = 13.2

export type Picture = { source: string; width: number; height: number }

/**
 * The bar for the apps: one picture with round ends, so that nothing comes between
 * what is used and the rest. The inner `svg` shows what is used, cut where it ends,
 * the digits with it, each half in the ink of its ground.
 */
export const barPicture = (bar: Bar): Picture => {
  const { told, filled, marked } = shares(bar)
  const { used, rest } = toneAt(bar.palette, bar.heat)
  const width = bar.cells * CELL
  const label = `${told}%`
  const labelWidth = (label.length - 1) * DIGIT + PERCENT_SIGN
  const labelStart = (width - labelWidth) / 2
  // Where auto-compact starts and nowhere else: moved aside, the line stood still from one window to the next.
  const line = marked === null ? null : Math.min(width - LINE, Math.max(0, marked * width - LINE / 2))
  const isOnDigits = line !== null && line + LINE > labelStart && line < labelStart + labelWidth
  const layer = ({ ground, ink }: Paint) =>
    `<rect width="${width}" height="${HEIGHT}" rx="${CORNER}" fill="${ground}"/>` +
    `<text x="${width / 2}" y="${BASELINE}" text-anchor="middle" font-family="system-ui, 'Segoe UI', sans-serif" font-size="${FONT}" font-weight="700" fill="${ink}">${label}</text>`
  // Over both halves, as it may stand on where one ends.
  const piece = (at: number, y: number, height: number) =>
    `<rect x="${at.toFixed(1)}" y="${y}" width="${LINE}" height="${height}" fill="${COMPACT_LINE.edge}"/>` +
    `<rect x="${(at + EDGE).toFixed(1)}" y="${y}" width="${LINE - 2 * EDGE}" height="${height}" fill="${COMPACT_LINE.core}"/>`
  const mark = line === null ? '' : isOnDigits ? piece(line, 0, NOTCH) + piece(line, HEIGHT - NOTCH, NOTCH) : piece(line, 0, HEIGHT)
  // Nothing used, nothing of its colour.
  const fill = filled === 0 ? '' : `<svg width="${(filled * width).toFixed(1)}" height="${HEIGHT}" overflow="hidden">${layer(used)}</svg>`
  const source =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${HEIGHT}" viewBox="0 0 ${width} ${HEIGHT}">${layer(rest)}${fill}${mark}</svg>`

  return { source, width, height: HEIGHT }
}
