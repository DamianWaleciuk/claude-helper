/** Cells a text takes: Japanese letters take two. */
export const textWidth = (text: string): number =>
  [...text].reduce((sum, letter) => sum + ((letter.codePointAt(0) ?? 0) >= 0x2e80 ? 2 : 1), 0)

/** The text in so many cells, with `…` in place of what has no room. */
export const clipText = (text: string, cells: number): string => {
  if (textWidth(text) <= cells) return text
  let clipped = ''
  for (const letter of text) {
    if (textWidth(clipped + letter) > cells - 1) break
    clipped += letter
  }
  return `${clipped.trimEnd()}…`
}
