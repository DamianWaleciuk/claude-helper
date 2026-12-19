import gifenc from 'gifenc'
import { PNG } from 'pngjs'

export type Frame = { png: Buffer; ms: number }

/** A GIF has 256 colours, and one of them stands for what did not change. */
const COLOURS = 255
/** So many of the commonest colours are kept as they are; the others, from the edges of letters, share the rest. */
const EXACT = 128
/** Pixels looked at for the palette: every one would take long and tell nothing more. */
const SAMPLE = 7

/** The colours for all frames: the commonest ones, and the best for what is left. */
function paletteOf(pictures: readonly Buffer[]): number[][] {
  const counts = new Map<number, number>()
  for (const data of pictures) {
    for (let at = 0; at < data.length; at += 4 * SAMPLE) {
      const colour = data.readUInt32BE(at)
      counts.set(colour, (counts.get(colour) ?? 0) + 1)
    }
  }
  const bytes = (colour: number) => [colour >>> 24, (colour >>> 16) & 255, (colour >>> 8) & 255, colour & 255]
  const common = [...counts].sort(([, a], [, b]) => b - a).map(([colour]) => bytes(colour))
  const others = common.slice(EXACT)
  const exact = common.slice(0, EXACT).map(([r = 0, g = 0, b = 0]) => [r, g, b])
  return others.length === 0 ? exact : [...exact, ...gifenc.quantize(Uint8Array.from(others.flat()), COLOURS - EXACT)]
}

/** One GIF of all frames, with the same colours throughout and only the pixels that changed in each. */
export function toGif(frames: readonly Frame[]): Uint8Array {
  const pictures = frames.map(({ png, ms }) => ({ ...PNG.sync.read(png), ms }))
  const palette = paletteOf(pictures.map(({ data }) => data))
  const nearest = new Map<number, number>()
  const indexOf = (data: Buffer, at: number) => {
    const colour = data.readUInt32BE(at)
    const known = nearest.get(colour)
    if (known !== undefined) return known
    const index = gifenc.nearestColorIndex(palette, [...data.subarray(at, at + 3)])
    nearest.set(colour, index)
    return index
  }

  const unchanged = palette.length
  const gif = gifenc.GIFEncoder()
  let before: Uint8Array | undefined
  for (const { data, width, height, ms } of pictures) {
    const pixels = new Uint8Array(width * height)
    for (let at = 0; at < pixels.length; at += 1) pixels[at] = indexOf(data, at * 4)
    const old = before
    gif.writeFrame(old ? pixels.map((colour, at) => (colour === old[at] ? unchanged : colour)) : pixels, width, height, {
      delay: ms,
      ...(old ? {} : { palette: [...palette, [0, 0, 0]], repeat: 0 }),
      transparent: old !== undefined,
      transparentIndex: unchanged,
      dispose: 1,
    })
    before = pixels
  }
  gif.finish()
  return gif.bytes()
}
