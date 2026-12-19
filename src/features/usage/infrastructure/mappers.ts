import type { AgentInfo, SessionContextUsage, SessionRateLimit } from 'claude-code'

import type { MeasuredContext } from '../application/ports'
import { percentOf } from '../domain/usage'
import type { Agent, LimitWindow } from '../domain/usage'

export const toContext = (c: SessionContextUsage): MeasuredContext => ({
  tokens: c.tokens ?? null,
  window: c.window,
  percent: c.percent ?? null,
})

export const toWindows = (list: readonly SessionRateLimit[]): LimitWindow[] =>
  list.map(w => {
    const at = w.resetsAt === undefined ? NaN : Date.parse(w.resetsAt)
    return { kind: w.kind, percent: w.percentUsed, resetsAt: Number.isNaN(at) ? null : at }
  })

const ACTIVE: readonly AgentInfo['status'][] = ['pending', 'running', 'waiting', 'idle']

export const toAgent = (agent: AgentInfo): Agent => {
  const window = agent.contextWindowSize ?? 0
  const isRead = window > 0 && agent.tokenCount > 0
  return {
    id: agent.id,
    name: agent.name ?? agent.description,
    isActive: ACTIVE.includes(agent.status),
    context: {
      tokens: isRead ? agent.tokenCount : null,
      window,
      percent: isRead ? percentOf(agent.tokenCount, window) : null,
      compactAt: null,
    },
  }
}
