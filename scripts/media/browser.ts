/** Takes pictures of HTML in a Chrome or Edge of the computer, spoken to over its own debugging protocol. */
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'

const PLACES = [
  process.env['CHROME'],
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
]
const START_TRIES = 100
const START_MS = 100

export type Camera = { shoot: (html: string) => Promise<Buffer>; aim: (width: number, height: number, density: number) => Promise<void>; close: () => Promise<void> }

export async function openCamera(css: string): Promise<Camera> {
  const path = PLACES.find(place => place !== undefined && existsSync(place))
  if (path === undefined) throw new Error('No Chrome found: give its path in CHROME.')
  const profile = mkdtempSync(join(tmpdir(), 'session-helper-'))
  const browser = spawn(path, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--hide-scrollbars', '--no-first-run', 'about:blank'], { stdio: 'ignore' })
  const gone = new Promise(done => browser.once('exit', done))

  const portFile = join(profile, 'DevToolsActivePort')
  for (let tries = 0; !existsSync(portFile); tries += 1) {
    if (tries === START_TRIES) throw new Error('The browser does not start.')
    await wait(START_MS)
  }
  const port = readFileSync(portFile, 'utf8').split('\n')[0]
  const pages = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()) as { type: string; webSocketDebuggerUrl: string }[]
  const page = pages.find(({ type }) => type === 'page')
  if (page === undefined) throw new Error('The browser has no page.')

  const socket = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((open, fail) => {
    socket.onopen = open
    socket.onerror = fail
  })
  const waiting = new Map<number, (answer: { result?: { data?: string; exceptionDetails?: unknown }; error?: unknown }) => void>()
  socket.onmessage = ({ data }) => {
    const answer = JSON.parse(String(data))
    waiting.get(answer.id)?.(answer)
    waiting.delete(answer.id)
  }
  let last = 0
  const send = async (method: string, params: object = {}) => {
    last += 1
    const id = last
    const answer = new Promise<Parameters<NonNullable<ReturnType<typeof waiting.get>>>[0]>(done => waiting.set(id, done))
    socket.send(JSON.stringify({ id, method, params }))
    const { result, error } = await answer
    if (error !== undefined || result?.exceptionDetails !== undefined) throw new Error(`${method}: ${JSON.stringify(error ?? result?.exceptionDetails)}`)
    return result
  }
  const run = (expression: string) => send('Runtime.evaluate', { expression, awaitPromise: true })

  await run(`document.head.innerHTML = ${JSON.stringify(`<meta charset="utf-8"><style>${css}</style>`)}`)
  return {
    aim: async (width, height, density) => void (await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: density, mobile: false })),
    async shoot(html) {
      await run(`document.body.innerHTML = ${JSON.stringify(html)}; Promise.all([...document.images].map(image => image.decode()))`)
      const shot = await send('Page.captureScreenshot', { format: 'png' })
      return Buffer.from(shot?.data ?? '', 'base64')
    },
    async close() {
      await send('Browser.close').catch(() => undefined)
      await gone
      rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
    },
  }
}
