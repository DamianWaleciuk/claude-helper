import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import { compactChanged } from '../../usage/api'
import { CLAUDE_KEYS } from '../domain/claude'
import type { ClaudeSettings } from '../domain/claude'

const claudeAtom = atom(
  { plugin: 'session-helper', key: 'settingsClaude' } as const,
  { rows: [], compactWindow: null },
  { shape: 'claude-1' },
)

/** A change Claude Code makes only once the answer under way is done; shown as made until then. */
let pendingWindow: { tokens: number | null } | null = null

export async function readClaude($: EngineInterface): Promise<ClaudeSettings> {
  return read($, claudeAtom)
}

async function compactWindow($: EngineInterface): Promise<number | null> {
  if (pendingWindow !== null) return pendingWindow.tokens
  const model = (await $.session.model()).replace(/\[.*\]$/, '')
  const { modelSettings } = (await $.settings.read()) as { modelSettings?: Record<string, { autoCompactWindow?: unknown } | undefined> }
  const held = modelSettings?.[model]?.autoCompactWindow
  return typeof held === 'number' ? held : null
}

/** Takes over what Claude Code holds, changed in `/config` or by another window too. */
export async function syncClaude($: EngineInterface): Promise<void> {
  const rows = (await $.config.list())
    // One that the organization holds cannot be changed here.
    .filter(row => CLAUDE_KEYS.includes(row.key) && !row.isLocked)
    .flatMap(({ key, value, options = [] }) =>
      typeof value === 'boolean' || typeof value === 'string' ? [{ key, value, options: [...options] }] : [])
  const next = { rows, compactWindow: await compactWindow($) }
  if (JSON.stringify(await read($, claudeAtom)) === JSON.stringify(next)) return
  await update($, claudeAtom, () => next)
  // The line on the bar follows a change made elsewhere too.
  await compactChanged($)
}

/** Changes a row of `/config`; answers why not, where it is refused. */
export async function setClaude($: EngineInterface, key: string, value: string | boolean): Promise<string | undefined> {
  const { deny } = await $.config.set({ key, value })
  if (deny !== undefined) return deny
  // Not read back: for a moment the list still holds the old value.
  await update($, claudeAtom, held => ({ ...held, rows: held.rows.map(row => (row.key === key ? { ...row, value } : row)) }))
  if (key === 'autoCompact' || key === 'model') await compactChanged($)
  return undefined
}

/**
 * Sets how full the context gets before auto-compact, for the model in use; null leaves it to Claude Code.
 * Answers once it is shown as chosen: Claude Code makes the change after the answer under way,
 * and a press that waited for it was given up after ten seconds, with an error in the log.
 */
export async function setCompactWindow($: EngineInterface, tokens: number | null): Promise<void> {
  const mine = { tokens }
  pendingWindow = mine
  await update($, claudeAtom, held => ({ ...held, compactWindow: tokens }))
  void applyCompactWindow($, mine).catch(() => undefined)
}

async function applyCompactWindow($: EngineInterface, mine: { tokens: number | null }): Promise<void> {
  const { tokens } = mine
  try {
    await $.command.run({ command: 'autocompact', args: tokens === null ? 'auto' : String(tokens) })
  } finally {
    if (pendingWindow === mine) pendingWindow = null
  }
  await syncClaude($)
  await compactChanged($)
}
