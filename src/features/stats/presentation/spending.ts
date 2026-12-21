import type { Words } from '../../../shared/i18n'
import { shortTokens } from '../../../shared/i18n/tokens'
import { clipText, textWidth } from '../../../shared/text-width'
import { agentsPercent, partsOf } from '../domain/spending'
import type { Part, Spending } from '../domain/spending'
import type { Tokens } from '../domain/tokens'
import type { Table } from './table'

const NONE = '-'
const LABEL_MIN = 12
const LABEL_MAX = 36
/** What a column of figures takes at least, and the gap after the names. */
const FIGURES_MIN = 12
const GAP = 2

/** `opus` of `claude-opus-5-5-20261001[1m]`: the family tells enough, and leaves room for the agent's name. */
export const modelName = (id: string): string => id.replace(/^.*claude-/, '').replace(/[-@[].*$/, '')

/** Who spent what share of the session, the names as long as there is room for them. */
export const spendingTable = (spending: Spending, usd: number, shown: number, columns: number, words: Words): Table => {
  const heads = [words.share, words.rebuilt]
  const room = columns - heads.length * (Math.max(FIGURES_MIN, ...heads.map(textWidth)) + 1) - GAP
  const width = Math.min(LABEL_MAX, Math.max(LABEL_MIN, room))
  const { conversation, agents, others } = partsOf(spending, usd, shown)
  const row = (label: string, { percent, count, tokens }: Part) => ({
    label: clipText(label, width),
    cells: [`${percent}%`, count === 0 ? NONE : `${count}× ${shortTokens(tokens)}`],
  })
  return {
    heads,
    rows: [
      row(words.conversation, conversation),
      ...agents.map(one => row([...(one.model === null ? [] : [modelName(one.model)]), one.name].join(' · '), one)),
      ...(others === null ? [] : [row(words.otherAgents, others)]),
    ],
  }
}

/** `Agents: Today 73% · 7 days 60%`; null where nothing was counted. */
export const agentsLine = (periods: readonly { label: string; tokens: Tokens }[], words: Words): string | null => {
  const told = periods.flatMap(({ label, tokens }) => {
    const percent = agentsPercent(tokens)
    return percent === null ? [] : [`${label} ${percent}%`]
  })
  return told.length === 0 ? null : `${words.agents}: ${told.join(' · ')}`
}
