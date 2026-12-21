import type { Words } from '../../../shared/i18n'
import { LANGUAGES } from '../../../shared/i18n/languages'
import { shortTokens } from '../../../shared/i18n/tokens'
import { THRESHOLDS } from '../../../shared/settings/settings'
import type { Settings } from '../../../shared/settings/settings'
import { countdown, dayOf, duration } from '../../../shared/time'
import { SESSION_LIMIT, WEEKLY_LIMIT } from '../constants'
import { contextHeat, fullest, heatOf, percentOf } from '../domain/usage'
import type { Agent, Context, Heat, Limits, LimitWindow, ModelLimit } from '../domain/usage'

/** One figure as every surface shows it. */
export type Meter = {
  label: string
  short: string
  /** null: no current reading */
  percent: number | null
  heat: Heat
  /** Where auto-compact starts, as a percentage of the bar. */
  marker: number | null
  detail: string
}

export type MetersInput = {
  limits: Limits | null
  context: Context | null
  agents: readonly Agent[]
  models: readonly ModelLimit[]
  now: number
  /** How long the session lasts. */
  elapsed: number | null
  settings: Settings
  words: Words
  /** The agent whose transcript is on screen. */
  agentId?: string | undefined
}

const resetText = (resetsAt: number, now: number, { resetFormat, language }: Settings): string => {
  if (resetFormat === 'countdown') return countdown(resetsAt - now)
  const isToday = dayOf(resetsAt) === dayOf(now)
  return new Date(resetsAt).toLocaleString(LANGUAGES[language].locale, {
    ...(isToday ? {} : { weekday: 'short' }),
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** The first two letters of each limit's name, or three where two are the same (Sesión, Semana). */
const shortLimits = ({ session, weekly }: Words): { session: string; weekly: string } => {
  const letters = session.slice(0, 2) === weekly.slice(0, 2) ? 3 : 2
  return { session: session.slice(0, letters), weekly: weekly.slice(0, letters) }
}

/** The first two letters of the agents' name, as the limits have theirs. */
const shortAgents = ({ agents }: Words): string => agents.slice(0, 2)

/** The context first, then the limits, and the time of the session last. */
export const meters = ({ limits, context, agents, models, now, elapsed, settings, words, agentId }: MetersInput): Meter[] => {
  const out: Meter[] = []
  const thresholds = THRESHOLDS[settings.warnings]
  const isShown = (id: Settings['hidden'][number]) => !settings.hidden.includes(id)

  const contextMeter = (label: string, short: string, c: Context, detail: string): Meter => ({
    label,
    short,
    percent: c.percent,
    heat: contextHeat(c, thresholds),
    marker: c.compactAt === null || !settings.hasCompactLine ? null : percentOf(c.compactAt, c.window),
    detail: settings.hasDetails ? detail : '',
  })
  const amount = (c: Context) => `${c.tokens === null ? '-' : shortTokens(c.tokens)}/${shortTokens(c.window)}`

  const viewed = agents.find(agent => agent.id === agentId)
  if (isShown('context')) {
    if (viewed) out.push(contextMeter(words.agent, shortAgents(words), viewed.context, amount(viewed.context)))
    else if (context) out.push(contextMeter(words.context, 'CTX', context, amount(context)))
  }
  if (isShown('agents') && !viewed) {
    const active = agents.filter(agent => agent.isActive)
    const top = fullest(active)
    // The fullest of them, and how many there are.
    if (top) out.push(contextMeter(words.agents, shortAgents(words), top.context, `×${active.length}`))
  }

  const limitMeter = (label: string, short: string, w: Omit<LimitWindow, 'kind'>): Meter => {
    const isOver = w.resetsAt !== null && w.resetsAt <= now
    return {
      label,
      short,
      percent: isOver ? null : Math.round(w.percent),
      heat: heatOf(w.percent, thresholds),
      marker: null,
      detail: isOver ? words.wasReset : w.resetsAt === null || !settings.hasDetails ? '' : resetText(w.resetsAt, now, settings),
    }
  }
  const shorts = shortLimits(words)
  for (const { id, kind } of [
    { id: 'session', kind: SESSION_LIMIT.kind },
    { id: 'weekly', kind: WEEKLY_LIMIT.kind },
  ] as const) {
    const w = limits?.windows.find(one => one.kind === kind)
    if (w && isShown(id)) out.push(limitMeter(words[id], shorts[id], w))
  }
  if (isShown('models')) out.push(...models.map(one => limitMeter(one.label, one.label.slice(0, 2), one)))
  if (elapsed !== null && isShown('duration'))
    out.push({ label: words.duration, short: words.duration, percent: null, heat: 0, marker: null, detail: duration(elapsed) })
  return out
}
