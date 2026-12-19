import type { SettingsClaude } from '../../../../types'

/** Settings of Claude Code itself, as the panel shows them. */
export type ClaudeSettings = SettingsClaude

/** The rows of `/config` the panel offers: switches, and choices among words of Claude Code's own. */
export const SWITCHES = ['autoCompact', 'idleCompaction', 'autoContinueAtUsageLimit', 'promptSuggestionEnabled', 'turnDuration', 'tips'] as const
export const LISTS = ['model', 'permissionMode', 'outputStyle'] as const
export type SwitchKey = (typeof SWITCHES)[number]
export type ListKey = (typeof LISTS)[number]
export const CLAUDE_KEYS: readonly string[] = [...SWITCHES, ...LISTS]

/** Claude Code takes no smaller one. */
const WINDOWS = [100_000, 150_000, 200_000, 300_000, 400_000, 500_000, 750_000]

/** The sizes to choose from, below the model's own context; one set elsewhere is among them. */
export const compactWindows = (contextWindow: number, held: number | null): number[] => {
  const sizes = WINDOWS.filter(size => size < contextWindow)
  return held === null || sizes.includes(held) ? sizes : [...sizes, held].sort((a, b) => a - b)
}
