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
const SMALLEST_WINDOW = 100_000
/**
 * The window that cost least on the conversations it was tried on, with few more compactions: see "Why 300k" in the README.
 * Marked among the choices, never set unasked.
 */
export const RECOMMENDED_WINDOW = 300_000
const TENTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

/**
 * The sizes to choose from, a tenth of the model's context apart: that differs with the
 * model and, for some, with the plan. One set elsewhere is among them.
 */
export const compactWindows = (contextWindow: number, held: number | null): number[] => {
  const sizes = TENTHS.map(tenth => Math.round((contextWindow * tenth) / 10)).filter(size => size >= SMALLEST_WINDOW)
  return held === null || sizes.includes(held) ? sizes : [...sizes, held].sort((a, b) => a - b)
}
