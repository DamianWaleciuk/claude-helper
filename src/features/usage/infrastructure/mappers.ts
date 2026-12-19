import type { SessionContextUsage, SessionRateLimit } from 'claude-code'

import type { Context, LimitWindow } from '../domain/usage'

export const toContext = (c: SessionContextUsage): Context => ({
  tokens: c.tokens ?? null,
  window: c.window,
  percent: c.percent ?? null,
})

export const toWindows = (list: readonly SessionRateLimit[]): LimitWindow[] =>
  list.map(w => {
    const at = w.resetsAt === undefined ? NaN : Date.parse(w.resetsAt)
    return { kind: w.kind, percent: w.percentUsed, resetsAt: Number.isNaN(at) ? null : at }
  })
