// The engine wants this contract in one file with no imports, so the values
// kept in $.state are declared here and each feature's domain re-exports its own.

// Feature: usage
export type UsageLimitWindow = {
  kind: string
  percent: number
  /** Milliseconds since the epoch; null when not reported. */
  resetsAt: number | null
}
/** `takenAt` is 0 when the age of the reading is unknown. */
export type UsageLimits = { takenAt: number; windows: UsageLimitWindow[] }
export type UsageContext = { tokens: number | null; window: number; percent: number | null }

declare module 'claude-code' {
  interface PluginState {
    'session-helper': {
      usageLimits: UsageLimits | null
      usageContext: UsageContext | null
      usageNow: number
    }
  }
}
