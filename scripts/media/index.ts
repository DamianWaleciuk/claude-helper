/**
 * Makes the pictures of the README: npm run media [-- <scene>].
 * With `--at <ms>` after the scene it writes .preview/<scene>-<ms>.png instead, to look at one moment.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { register } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { openCamera } from './browser'
import { toGif } from './gif'
import type { Frame } from './gif'
import { DENSITY, PAGE } from './style'

// The plugin imports 'claude-code', which only Claude Code has: here that is `engine.ts`.
const engine = pathToFileURL(join(import.meta.dirname, 'engine.ts')).href
register(`data:text/javascript,${encodeURIComponent(
  `export const resolve = (name, context, next) => next(name === 'claude-code' ? ${JSON.stringify(engine)} : name, context)`,
)}`)
const { SCENES } = await import('./scenes')

const TICK_MS = 100
const ROOT = join(import.meta.dirname, '..', '..')

const [only, , at] = process.argv.slice(2)
const names = only === undefined ? Object.keys(SCENES) : [only]
const camera = await openCamera(PAGE)
try {
  for (const name of names) {
    const open = SCENES[name]
    if (open === undefined) throw new Error(`No scene "${name}". There are: ${Object.keys(SCENES).join(', ')}`)
    const scene = await open()
    await camera.aim(scene.width, scene.height, DENSITY)

    const end = at === undefined ? scene.lengthMs : Number(at) + TICK_MS
    const frames: Frame[] = []
    let shown = ''
    for (let ms = 0; ms < Math.max(end, TICK_MS); ms += TICK_MS) {
      const page = await scene.draw(ms)
      const last = frames.at(-1)
      if (at !== undefined) shown = page
      else if (last !== undefined && page === shown) last.ms += TICK_MS
      else {
        frames.push({ png: await camera.shoot(page), ms: TICK_MS })
        shown = page
      }
    }

    const [first] = frames
    const path = at === undefined ? scene.path : join('.preview', `${name}-${at}.png`)
    const bytes = first === undefined ? await camera.shoot(shown) : scene.lengthMs === 0 ? first.png : toGif(frames)
    mkdirSync(join(ROOT, path, '..'), { recursive: true })
    writeFileSync(join(ROOT, path), bytes)
    console.log(`${path}: ${frames.length} frames, ${Math.round(bytes.length / 1024)} KB`)
  }
} finally {
  await camera.close()
}
