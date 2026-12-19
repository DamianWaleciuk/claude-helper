declare module 'gifenc' {
  type FrameOptions = {
    /** Needed for the first frame; the rest share it. */
    palette?: number[][]
    delay: number
    /** 0 is for ever. */
    repeat?: number
    transparent?: boolean
    transparentIndex?: number
    /** What becomes of the frame after it: 1 leaves it under the next. */
    dispose?: number
  }
  type Encoder = {
    writeFrame(index: Uint8Array, width: number, height: number, options: FrameOptions): void
    finish(): void
    bytes(): Uint8Array
  }
  const gifenc: {
    GIFEncoder(): Encoder
    /** The colours, at most so many, that stand best for these pixels of four bytes each. */
    quantize(rgba: Uint8Array, maxColors: number): number[][]
    nearestColorIndex(palette: number[][], pixel: number[]): number
  }
  export default gifenc
}
