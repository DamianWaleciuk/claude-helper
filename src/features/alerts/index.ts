import type { EngineInterface, On } from 'claude-code'

import { wordsIn } from '../../shared/i18n'
import type { Words } from '../../shared/i18n'
import { shortTokens } from '../../shared/i18n/tokens'
import { readSettings } from '../../shared/settings/state'
import { countdown } from '../../shared/time'
import { paceOf, readUsage, SESSION_LIMIT, WEEKLY_LIMIT } from '../usage/api'
import { TICK_MS, TOAST_MS } from './constants'
import { expiredTokens, isSameReset, resetsOf, runsOutSoon } from './domain/alerts'
import type { Watched } from './domain/alerts'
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

export async function startAlerts($: EngineInterface): Promise<void> {
  let seen: Watched[] = []
  /** The reset before which each limit was told to run out. */
  const told = new Map<string, number>()
  const look = async () => {
    const { language, hasLimitAlerts } = await readSettings($)
    // With nothing to draw on, as in `claude -p`, a word would be lost, and the other windows would not say it.
    if (!hasLimitAlerts || (await $.session.surfaces()).length === 0) {
      seen = []
      return
    }
    const words = wordsIn(language)
    const now = await $.clock.now()
    const before = seen
    seen = await readWatched($, now, words)
    for (const one of resetsOf(before, now)) await tellReset($, one, words)
    for (const one of seen) {
      const at = runsOutSoon(one, now)
      if (at === null || isSameReset(told.get(one.id), one.resetsAt, one.length)) continue
      told.set(one.id, one.resetsAt)
      $.ui.toast(`${one.label} · ${words.pace}: ${words.runsOutIn} ${countdown(at - now)}`, { timeoutMs: TOAST_MS })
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

/** Told as the person begins to type: early enough to start anew instead, and not to an empty chair. */
export const registerAlerts = (on: On): void => {
  on('prompt.edit', ($, e, next) => {
    // Typing never waits for it.
    void tellCache($).catch(() => undefined)

    return next(e)
  })
}
