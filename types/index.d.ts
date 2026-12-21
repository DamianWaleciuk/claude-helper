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
  /** Passed tests and progress are left out of what Claude reads. */
  isTrimming: boolean
  /** A compaction is told to keep instructions and decisions word for word. */
  isKeeping: boolean
  /** Claude writes the plain hyphen alone, and every other dash it writes is put right. */
  isPlainDashes: boolean
  /** Tells when a limit is about to run out, and when one that was nearly used up is reset. */
  hasLimitAlerts: boolean
  /** Tells, as the person begins to type, that the prompt cache expired. */
  hasCacheAlert: boolean
  /** Tells when Claude waits for the person, and when it is done after a long work. */
  stateAlert: 'off' | 'waiting' | 'all'
  /** How many minutes of work make "done" worth telling. */
  doneAfterMinutes: 1 | 5 | 15
  /** Tells of a call the check of auto mode did not judge. */
  hasStuckAlert: boolean
  /** The advice of the week in the statistics. */
  hasAdvice: boolean
  /** The table of projects in the statistics. */
  hasProjects: boolean
  /** The charts of the busy days and hours in the statistics. */
  hasRhythm: boolean
  /** The advice in the pane of the context. */
  hasContextAdvice: boolean
  /** Reminders of the handoff note. */
  hasHandoff: boolean
  /** How many other plugins stand under the limits in the band above the prompt of the apps. */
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
/** `saved`: what trimmed outputs spared Claude, an estimate. `usd`: what all of it would cost at API prices, as Claude Code estimates it; `mainUsd` and `agentsUsd` part it, and are 0 for the time before they were counted. `rebuilt`: tokens written anew to a cache that had expired. */
export type StatsTokens = { input: number; output: number; cache: number; saved: number; usd: number; mainUsd: number; agentsUsd: number; rebuilt: number }
/** What each agent of the session cost, kept as Claude Code forgets agents that ended. */
export type StatsSpending = {
  /** When the session began; another one starts over. */
  startedAt: number
  /** The cost from before the plugin began, of which nobody knows whose it was. */
  before: number
  agents: { id: string; name: string; model: string | null; usd: number }[]
  /** Caches written anew after they expired; the id is '' for the conversation. */
  rebuilds: { id: string; count: number; tokens: number }[]
}

// Feature: context
export type ContextPart = { id: 'messages' | 'toolResults' | 'systemTools' | 'mcp' | 'skills' | 'memory' | 'agents' | 'system'; tokens: number }
export type ContextItem = { kind: 'server' | 'tool' | 'file'; name: string; tokens: number }
export type ContextAdvice = { kind: 'unusedServer' | 'heavyTool' | 'heavyMemory'; name: string; tokens: number }
export type ContextPicture = { parts: ContextPart[]; items: ContextItem[]; advice: ContextAdvice | null }

declare module 'claude-code' {
  interface PluginState {
    'session-helper': {
      settings: HelperSettings | null
      settingsClaude: Shaped<SettingsClaude>
      /** The group of settings looked at; null before one is chosen. */
      settingsSection: string | null
      navigationBand: Shaped<string[]>
      usageLimits: Shaped<UsageLimits | null>
      usageContext: Shaped<UsageContext | null>
      usageAgents: Shaped<UsageAgent[]>
      usageAccount: Shaped<UsageAccount | null>
      usageNow: number
      /** How long the session lasts, to the minute; null before the first reading. */
      usageElapsed: number | null
      statsSession: Shaped<StatsTokens>
      /** The month looked at, `2026-01`; null for the one it is. */
      statsMonth: string | null
      /** The week of the busy times looked at, by its Monday; null for all of them together. */
      statsWeek: string | null
      /** The cost of the session that is in the days already. */
      statsCounted: number
      statsSpending: Shaped<StatsSpending>
      contextPicture: Shaped<ContextPicture | null>
    }
  }
}
