/**
 * The colours of the bars. Each ground comes with its own ink, so the digits
 * read on every theme: the theme's own colours promise no contrast (in VS Code
 * its `warning` can be the colour of the text).
 */
export type Paint = { ground: string; ink: string }
/** `rest`, what is not used yet, is a dark shade of the same colour, so that a bar reads as one. */
export type Tone = { used: Paint; rest: Paint }
export type Palette = Record<'ok' | 'warning' | 'error', Tone>

const DARK = '#20222c'
/** How much of its colour the rest of a bar keeps. */
const SHADE = 0.3

const channels = (hex: string) => [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16))
const mixed = (from: string, to: string, share: number): string => {
  const target = channels(to)
  const parts = channels(from).map((value, i) => Math.round(value + ((target[i] ?? 0) - value) * share))
  return `#${parts.map(value => value.toString(16).padStart(2, '0')).join('')}`
}

const tone = (ground: string): Tone => ({
  used: { ground, ink: '#10131a' },
  rest: { ground: mixed(DARK, ground, SHADE), ink: '#f1f3fa' },
})
const AMBER = tone('#e5a54b')
const RED = tone('#f07178')

/** The line where auto-compact starts. The edge keeps it apart from a bar that is red itself; the terminal has no edges, but a shade for each ground. */
export const COMPACT_LINE = { core: '#ff4040', edge: '#10131a', onUsed: '#a00018', onRest: '#ff6b6b' } as const

/** Faint text in a picture, which knows nothing of the theme: reads on light and on dark. */
export const FAINT = '#868691'

/** The line between plugins: a grey as the frames have, see-through, so that it shows on light and on dark. The theme's `promptBorder` can be the colour of the ground. */
export const RULE = '#7f7f7f4d'

export const PALETTES = {
  green: { ok: tone('#4cc38a'), warning: AMBER, error: RED },
  blue: { ok: tone('#5aa9ff'), warning: AMBER, error: RED },
  violet: { ok: tone('#b794f6'), warning: AMBER, error: RED },
  /** Told apart with any colour vision (after Okabe and Ito). */
  colorBlind: { ok: tone('#56b4e9'), warning: tone('#f0e442'), error: tone('#e8702a') },
} as const satisfies Record<string, Palette>

const luminanceOf = (hex: string): number => {
  const [red = 0, green = 0, blue = 0] = channels(hex).map(value => value / 255).map(part => (part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4))
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}
/** How far apart two colours are to the eye, from 1 to 21. */
export const contrastOf = (a: string, b: string): number => {
  const [dark, light] = [luminanceOf(a), luminanceOf(b)].sort((one, other) => one - other)
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05)
}

/**
 * The shades from the rest of a bar to what is used of it, `steps` of them over the first, for what is told by how deep its colour is.
 * Each has the ink of the two that reads better on it.
 */
export const shadesOf = ({ ok: { used, rest } }: Palette, steps: number): Paint[] =>
  Array.from({ length: steps + 1 }, (_, at) => {
    const ground = mixed(rest.ground, used.ground, at / steps)
    return { ground, ink: contrastOf(ground, used.ink) >= contrastOf(ground, rest.ink) ? used.ink : rest.ink }
  })

/** The colours at a heat from 0 to 1: over the one of a warning to the one of an error, without a leap. */
export const toneAt = ({ ok, warning, error }: Palette, heat: number): Tone => {
  if (heat <= 0) return ok
  if (heat >= 1) return error
  const [from, to, share] = heat < 0.5 ? [ok, warning, heat * 2] : [warning, error, heat * 2 - 1]
  return tone(mixed(from.used.ground, to.used.ground, share))
}
