import type { Words } from '../../../shared/i18n'
import { shareOfTokens } from '../../../shared/i18n/tokens'
import { compactWindows, LISTS, RECOMMENDED_WINDOW, SWITCHES } from '../domain/claude'
import type { ClaudeSettings, ListKey, SwitchKey } from '../domain/claude'
import type { Choice, Row, Section } from './sections'

const COMPACTION: readonly SwitchKey[] = ['autoCompact', 'idleCompaction']

/** The context of the session: its whole window, and where auto-compact runs in it. */
export type ContextSize = { window: number; compactAt: number | null }

/** The settings of Claude Code itself; a row it does not have here is left out. */
export const claudeSection = ({ rows, compactWindow }: ClaudeSettings, { window, compactAt }: ContextSize, words: Words): Section => {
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
      isOwnName: true,
      isChosen: held(key)?.value === value,
      target: { of: 'claude', key, value },
    })),
  })
  const size = (tokens: number | null): Choice => ({
    key: `claude-window-${tokens ?? 'auto'}`,
    label: tokens === null ? words.automatic : `${shareOfTokens(tokens, window)}${tokens === RECOMMENDED_WINDOW ? ` · ${words.recommended}` : ''}`,
    isChosen: compactWindow === tokens,
    target: { of: 'window', tokens },
  })
  const isCompacting = held('autoCompact')?.value === true

  const all: Row[] = [
    { title: words.compaction, kind: 'many', choices: switches(COMPACTION) },
    {
      title: words.compactWindow,
      kind: 'one',
      choices: isCompacting ? [size(null), ...compactWindows(window, compactWindow).map(size)] : [],
      // Claude Code compacts a little before the window chosen is full.
      ...(compactAt === null ? {} : { note: `${words.autoCompactAt} ${shareOfTokens(compactAt, window)}` }),
    },
    ...LISTS.map(list),
    { title: words.behaviour, kind: 'many', choices: switches(SWITCHES.filter(key => !COMPACTION.includes(key))) },
  ]
  return { id: 'claude', title: 'Claude Code', rows: all.filter(row => row.choices.length > 0) }
}
