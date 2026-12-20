import type { EngineInterface, On } from 'claude-code'

import { wordsIn } from '../../shared/i18n'
import type { Words } from '../../shared/i18n'
import { shortTokens } from '../../shared/i18n/tokens'
import { readSettings } from '../../shared/settings/state'
import { countdown, MINUTE } from '../../shared/time'
import { readAdvice } from '../stats/api'
import { paceOf, readUsage, SESSION_LIMIT, WEEKLY_LIMIT } from '../usage/api'
import { STATE_DELAY_MS, STATE_KEY, TICK_MS, TOAST_MS } from './constants'
import { expiredTokens, isSameReset, resetsOf, runsOutSoon } from './domain/alerts'
import type { Watched } from './domain/alerts'
import { hear, stateNews } from './domain/state'
import type { Doing, Heard } from './domain/state'
import { stuckNews } from './domain/stuck'
import { claimReset } from './infrastructure/claims'

async function readWatched($: EngineInterface, now: number, words: Words): Promise<Watched[]> {
  const { limits, models } = await readUsage($)
  const of = (kind: string) => limits?.windows.find(one => one.kind === kind)
  return [
    { id: SESSION_LIMIT.kind, label: words.session, length: SESSION_LIMIT.length, window: of(SESSION_LIMIT.kind) },
    { id: WEEKLY_LIMIT.kind, label: words.weekly, length: WEEKLY_LIMIT.length, window: of(WEEKLY_LIMIT.kind) },
    ...models.map(one => ({ id: `model-${one.label}`, label: one.label, length: WEEKLY_LIMIT.length, window: { ...one, kind: WEEKLY_LIMIT.kind } })),
  ].flatMap(({ window, ...one }) =>
    window === undefined || window.resetsAt === null
      ? []
      : [{ ...one, percent: window.percent, resetsAt: window.resetsAt, pace: paceOf(window, one.length, now) }])
}

/** The person may be away, so a reset goes out as a notification of the system, from one window alone. */
async function tellReset($: EngineInterface, { id, label, resetsAt, length }: Watched, words: Words): Promise<void> {
  if (!(await claimReset($, id, resetsAt, length))) return
  const text = `${label}: ${words.limitReset}`
  const { isSent } = await $.ui.notify(text, { title: words.limits, key: `reset-${id}` })
  if (!isSent) $.ui.toast(text, { timeoutMs: TOAST_MS })
}

/** The advice of the week, once in each weekly window, from one window alone; with none to give, nothing is claimed. */
async function tellAdvice($: EngineInterface, watched: Watched[]): Promise<void> {
  const weekly = watched.find(one => one.id === WEEKLY_LIMIT.kind)
  if (weekly === undefined) return
  const advice = await readAdvice($)
  if (advice === null || !(await claimReset($, 'advice', weekly.resetsAt, WEEKLY_LIMIT.length))) return
  $.ui.toast(advice, { timeoutMs: TOAST_MS })
}

export async function startAlerts($: EngineInterface): Promise<void> {
  let seen: Watched[] = []
  /** The reset before which each limit was told to run out. */
  const told = new Map<string, number>()
  const look = async () => {
    const { language, hasLimitAlerts, hasHandoff } = await readSettings($)
    // With nothing to draw on, as in `claude -p`, a word would be lost, and the other windows would not say it.
    if ((await $.session.surfaces()).length === 0) {
      seen = []
      return
    }
    const words = wordsIn(language)
    const now = await $.clock.now()
    const watched = await readWatched($, now, words)
    // The advice never stops the limit alerts.
    await tellAdvice($, watched).catch(() => undefined)
    if (!hasLimitAlerts) {
      seen = []
      return
    }
    const before = seen
    seen = watched
    for (const one of resetsOf(before, now)) await tellReset($, one, words)
    for (const one of seen) {
      const at = runsOutSoon(one, now)
      if (at === null || isSameReset(told.get(one.id), one.resetsAt, one.length)) continue
      told.set(one.id, one.resetsAt)
      const hint = hasHandoff ? ` · ${words.handoffHint}` : ''
      $.ui.toast(`${one.label} · ${words.pace}: ${words.runsOutIn} ${countdown(at - now)}${hint}`, { timeoutMs: TOAST_MS })
    }
  }
  $.clock.every(TICK_MS, () => void look().catch(() => undefined))
}

/** The expired cache that was told of, by its time. */
let toldCache: number | undefined

async function tellCache($: EngineInterface): Promise<void> {
  const { promptCache } = await $.session.usage()
  const tokens = expiredTokens(promptCache)
  const expiredAt = promptCache?.expiresAt ?? 0
  if (tokens === null || toldCache === expiredAt) return
  const { language, hasCacheAlert } = await readSettings($)
  if (!hasCacheAlert) return
  toldCache = expiredAt
  $.ui.toast(wordsIn(language).cacheExpired.replace('{tokens}', shortTokens(tokens)), { timeoutMs: TOAST_MS })
}

/** What was heard of the state last, as `toldCache` is kept. */
let heard: Heard = null
/** Whether the classifier is out, and the person was told of it. */
let isStuck = false
/** The raises of the state are told one after another, so a cancel never comes before the notice it is meant for. */
let stateChain: Promise<void> = Promise.resolve()

async function tellState($: EngineInterface, state: Doing): Promise<void> {
  const { language, stateAlert, doneAfterMinutes } = await readSettings($)
  const now = await $.clock.now()
  const news = stateNews(heard, state, now, stateAlert, doneAfterMinutes * MINUTE)
  heard = hear(heard, state, now)
  if (news === null) return
  if (news.kind === 'cancel') {
    await $.ui.cancelNotify(STATE_KEY)
    return
  }
  // The terminal has the person's eyes already; a notification is for the apps.
  if (!(await $.session.surfaces()).some(surface => surface !== 'terminal')) return
  const words = wordsIn(language)
  const text = { permission: words.waitsForConsent, answer: words.waitsForAnswer, done: words.isDone }[news.what]
  await $.ui.notify(text, { title: words.claude, key: STATE_KEY, delayMs: STATE_DELAY_MS, untilBack: true })
}

/** Only a call of the main loop counts; an outage is told once, until the classifier judges again. */
async function tellStuck($: EngineInterface, verdict: { decision: string; plugin?: string }): Promise<void> {
  const news = stuckNews(isStuck, verdict)
  // Set before anything is awaited, so two calls at once tell it once.
  isStuck = news.isStuck
  if (!news.isTold) return
  const { language, hasStuckAlert } = await readSettings($)
  // With nothing to draw on, as in `claude -p`, the word would be lost; the outage is not begun, so a later call can tell it.
  if (!hasStuckAlert || (await $.session.surfaces()).length === 0) {
    isStuck = false
    return
  }
  $.ui.toast(wordsIn(language).notJudged, { timeoutMs: TOAST_MS })
}

/** Told as the person begins to type: early enough to start anew instead, and not to an empty chair. */
export const registerAlerts = (on: On): void => {
  on('prompt.edit', ($, e, next) => {
    // Typing never waits for it.
    void tellCache($).catch(() => undefined)

    return next(e)
  })

  on('session.state', async ($, e, next) => {
    const result = await next(e)
    stateChain = stateChain.then(() => tellState($, e)).catch(() => undefined)
    return result
  }).catch(($, e, next) => next(e))

  // Only watches: the verdict is what `next` gave, never changed.
  on('tool.judge', async ($, e, next) => {
    const verdict = await next(e)
    if (e.agentId === undefined) void tellStuck($, verdict).catch(() => undefined)
    return verdict
  }).catch(($, e, next) => next(e))
}
