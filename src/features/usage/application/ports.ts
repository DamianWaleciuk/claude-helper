import type { Account } from '../domain/account'
import type { Agent, Context, Limits } from '../domain/usage'

export type MeasuredContext = Omit<Context, 'compactAt'>

/** What the use cases need from outside; implemented in infrastructure. */
export type UsagePorts = {
  now: () => Promise<number>
  /** The session's start and current figures, the limits with an unknown age. */
  measure: () => Promise<{ startedAt: number; context: MeasuredContext; limits: Limits | null }>
  /** Where auto-compact runs, in tokens. Counted over the whole context, so not for every tick. */
  compactAt: () => Promise<number | null>
  agents: () => Promise<Agent[]>
  /** The plan and all limits, as Claude Code tells them; kept for every session. */
  account: {
    /** Takes seconds; null where there is no answer. */
    ask: (now: number) => Promise<Account | null>
    askedAt: () => Promise<number>
    setAskedAt: (now: number) => Promise<void>
    load: () => Promise<Account | null>
    save: (account: Account) => Promise<void>
  }
  /** The last limits any session measured. */
  shared: {
    load: () => Promise<Limits | null>
    save: (limits: Limits) => Promise<void>
  }
  /** What the views draw from. */
  view: {
    context: () => Promise<Context | null>
    setNow: (now: number) => Promise<void>
    setElapsed: (elapsed: number) => Promise<void>
    setContext: (context: Context) => Promise<void>
    setAgents: (agents: Agent[]) => Promise<void>
    setAccount: (account: Account | null) => Promise<void>
    updateLimits: (change: (held: Limits | null) => Limits | null) => Promise<void>
  }
}
