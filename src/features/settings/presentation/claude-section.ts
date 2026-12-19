import type { Words } from '../../../shared/i18n'
import { shortTokens } from '../../../shared/i18n/tokens'
import { compactWindows, LISTS, SWITCHES } from '../domain/claude'
import type { ClaudeSettings, ListKey, SwitchKey } from '../domain/claude'
import type { Choice, Row, Section } from './sections'

const COMPACTION: readonly SwitchKey[] = ['autoCompact', 'idleCompaction']

/** The settings of Claude Code itself; a row it does not have here is left out. */
export const claudeSection = ({ rows, compactWindow }: ClaudeSettings, contextWindow: number, words: Words): Section => {
  const held = (key: string) => rows.find(row => row.key === key)
  const switches = (keys: readonly SwitchKey[]): Choice[] =>
    keys.flatMap(key => {
      const value = held(key)?.value
      return typeof value === 'boolean'
        ? [{ key: `claude-${key}`, label: words[key], isChosen: value, target: { of: 'claude', key, value: !value } } as const]
        : []
    })
  const list = (key: ListKey): Row => ({
    title: words[key],
    kind: 'one',
    choices: (held(key)?.options ?? []).map(value => ({
      key: `claude-${key}-${value}`,
      // Claude Code's own names, as it shows them.
      label: value,
      isChosen: held(key)?.value === value,
      target: { of: 'claude', key, value },
    })),
  })
  const size = (tokens: number | null): Choice => ({
    key: `claude-window-${tokens ?? 'auto'}`,
    label: tokens === null ? words.automatic : shortTokens(tokens),
    isChosen: compactWindow === tokens,
    target: { of: 'window', tokens },
  })
  const isCompacting = held('autoCompact')?.value === true

  const all: Row[] = [
    { title: words.compaction, kind: 'many', choices: switches(COMPACTION) },
    {
      title: words.compactWindow,
      kind: 'one',
      choices: isCompacting ? [size(null), ...compactWindows(contextWindow, compactWindow).map(size)] : [],
    },
    ...LISTS.map(list),
    { title: words.behaviour, kind: 'many', choices: switches(SWITCHES.filter(key => !COMPACTION.includes(key))) },
  ]
  return { id: 'claude', title: 'Claude Code', rows: all.filter(row => row.choices.length > 0) }
}
