// The engine wants this contract in one file with no imports, so the values
// kept in $.state are declared here and their owners re-export them.

// Shared: settings
export type HelperMeterId = 'context' | 'agents' | 'session' | 'weekly' | 'models' | 'duration'
export type HelperSettings = {
  language: 'en' | 'pl' | 'de' | 'es' | 'fr' | 'ja' | 'pt'
  resetFormat: 'countdown' | 'clock'
  /** How early the colours of the limits warn. */
  warnings: 'early' | 'normal' | 'late'
  hidden: HelperMeterId[]
  barWidth: 'narrow' | 'normal' | 'wide'
  colors: 'green' | 'blue' | 'violet' | 'colorBlind'
  labels: 'full' | 'short'
  /** Whether a bar tells what is used, or what is left. */
  percentage: 'used' | 'remaining'
  /** Amounts and times beside the bars. */
  hasDetails: boolean
  /** The line where auto-compact starts. */
  hasCompactLine: boolean
  /** In VS Code: in the band above the prompt, or as a tab over it. */
  place: 'band' | 'tab'
  /** How many other plugins stand under the limits in that band. */
  rowsBelow: number
}

// Feature: settings
/** The settings of Claude Code that the panel changes. */
export type SettingsClaude = {
  rows: { key: string; value: string | boolean; options: string[] }[]
  /** Tokens auto-compact counts as the whole context; null leaves it to Claude Code. */
  compactWindow: number | null
}

// Feature: usage
export type UsageLimitWindow = {
  kind: string
  percent: number
  /** Milliseconds since the epoch; null when not reported. */
  resetsAt: number | null
}
/** `takenAt` is 0 when the age of the reading is unknown. */
export type UsageLimits = { takenAt: number; windows: UsageLimitWindow[] }
/** The weekly limit of one model, such as Fable. */
export type UsageModelLimit = { label: string; percent: number; resetsAt: number | null }
/** What Claude Code says of the account. `plan` is its own word, such as `max`. */
export type UsageAccount = { takenAt: number; plan: string | null; windows: UsageLimitWindow[]; models: UsageModelLimit[] }
export type UsageContext = {
  tokens: number | null
  window: number
  percent: number | null
  /** Tokens at which auto-compact runs; null when off or unknown. */
  compactAt: number | null
}
export type UsageAgent = { id: string; name: string; isActive: boolean; context: UsageContext }

// Feature: stats
export type StatsTokens = { input: number; output: number; cache: number }

declare module 'claude-code' {
  interface PluginState {
    'session-helper': {
      settings: HelperSettings | null
      settingsClaude: Shaped<SettingsClaude>
      navigationBand: Shaped<string[]>
      usageLimits: Shaped<UsageLimits | null>
      usageContext: Shaped<UsageContext | null>
      usageAgents: Shaped<UsageAgent[]>
      usageAccount: Shaped<UsageAccount | null>
      usageNow: number
      /** How long the session lasts, to the minute; null before the first reading. */
      usageElapsed: number | null
      statsSession: Shaped<StatsTokens>
    }
  }
}
