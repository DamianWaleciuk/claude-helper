import type { Context, Limits } from '../domain/usage'

/** What the use cases need from outside; implemented in infrastructure. */
export type UsagePorts = {
  now: () => Promise<number>
  /** The session's current figures, the limits with an unknown age. */
  measure: () => Promise<{ context: Context; limits: Limits | null }>
  /** The last limits any session measured. */
  shared: {
    load: () => Promise<Limits | null>
    save: (limits: Limits) => Promise<void>
  }
  /** What the views draw from. */
  view: {
    setNow: (now: number) => Promise<void>
    setContext: (context: Context) => Promise<void>
    updateLimits: (change: (held: Limits | null) => Limits | null) => Promise<void>
  }
}
