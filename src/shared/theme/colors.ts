/**
 * The colours of the bars. Each ground comes with its own ink, so the digits
 * read on every theme: the theme's own colours promise no contrast (in VS Code
 * its `warning` can be the colour of the text).
 */
export type Paint = { ground: string; ink: string }
export type Palette = Record<'ok' | 'warning' | 'error' | 'track', Paint>

const on = (ground: string): Paint => ({ ground, ink: '#10131a' })
/** What is not used yet. */
const TRACK: Paint = { ground: '#3b4058', ink: '#f1f3fa' }
const AMBER = on('#e5a54b')
const RED = on('#f07178')

/** Faint text in a picture, which knows nothing of the theme: reads on light and on dark. */
export const FAINT = '#868691'

export const PALETTES = {
  green: { ok: on('#4cc38a'), warning: AMBER, error: RED, track: TRACK },
  blue: { ok: on('#5aa9ff'), warning: AMBER, error: RED, track: TRACK },
  violet: { ok: on('#b794f6'), warning: AMBER, error: RED, track: TRACK },
  /** Told apart with any colour vision (after Okabe and Ito). */
  colorBlind: { ok: on('#56b4e9'), warning: on('#f0e442'), error: on('#e8702a'), track: TRACK },
} as const satisfies Record<string, Palette>
