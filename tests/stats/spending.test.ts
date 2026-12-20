import { expect, test } from 'claude-code/testing'

import { addRebuild, agentsPercent, begin, isRebuild, NO_SPENDING, noteAgents, partCost, partsOf, stepOf } from '../../src/features/stats/domain/spending'
import { agentsLine, modelName, spendingTable } from '../../src/features/stats/presentation/spending'
import { widthsOf } from '../../src/features/stats/presentation/table'
import { NO_TOKENS } from '../../src/features/stats/domain/tokens'
import { wordsIn } from '../../src/shared/i18n'
import { LANGUAGE_CODES } from '../../src/shared/i18n/languages'
import { clipText, textWidth } from '../../src/shared/text-width'
import { HOUR, MINUTE } from '../../src/shared/time'

const agent = (id: string, usd: number) => ({ id, name: `Look at ${id}`, model: 'claude-opus-5-5', usd })

test('a cost goes to the agents by what they took since the last count, the rest to the conversation', () => {
  const first = noteAgents(begin(NO_SPENDING, 1, 0, []), 1, [agent('a', 1)])
  const second = noteAgents(first, 1, [agent('a', 1.5), agent('b', 0.5)])
  expect(partCost(3, first, second)).toEqual({ mainUsd: 2, agentsUsd: 1 })
  // An agent is never told more than there was.
  expect(partCost(0.25, first, second)).toEqual({ mainUsd: 0, agentsUsd: 0.25 })
  expect(partCost(2, second, second)).toEqual({ mainUsd: 2, agentsUsd: 0 })
})

test('an agent Claude Code forgot stays, and another session starts over', () => {
  const held = noteAgents(begin(NO_SPENDING, 1, 0, []), 1, [agent('a', 1)])
  expect(noteAgents(held, 1, []).agents).toEqual([agent('a', 1)])
  // Counted from nothing after a resume, it has not spent less.
  expect(noteAgents(held, 1, [agent('a', 0.1)]).agents).toEqual([agent('a', 1)])
  expect(noteAgents(held, 2, [])).toEqual({ ...NO_SPENDING, startedAt: 2 })
})

test('what a resumed session brought along is no one’s, also after the plugin is loaded again', () => {
  const held = begin(NO_SPENDING, 1, 5, [agent('a', 1)])
  expect(held.before).toBe(4)
  expect(begin(held, 1, 9, [])).toBe(held)
  const { conversation, agents } = partsOf(noteAgents(held, 1, [agent('a', 3)]), 8, 5)
  expect([conversation.percent, agents[0]?.percent]).toEqual([25, 75])
})

test('the costliest agents come first, and the others go together with their caches', () => {
  let held = noteAgents(begin(NO_SPENDING, 1, 0, []), 1, [agent('a', 1), agent('b', 5), agent('c', 2)])
  for (const id of ['a', 'c', 'c']) held = addRebuild(held, id, 100_000)
  const { agents, others } = partsOf(held, 10, 1)
  expect(agents.map(({ name, percent, count }) => [name, percent, count])).toEqual([['Look at b', 50, 0]])
  expect(others).toEqual({ name: null, model: null, percent: 30, count: 3, tokens: 300_000 })
  expect(partsOf(NO_SPENDING, 0, 5).conversation.percent).toBe(0)
})

test('a cache is written anew only past its lifetime, which the last write tells', () => {
  const tokens = { written: 150_000, read: 10_000, writtenForHour: 0, writtenForMinutes: 150_000 }
  const short = stepOf(undefined, 0, tokens)
  expect(isRebuild(undefined, HOUR, tokens)).toBe(false)
  expect(isRebuild(short, 4 * MINUTE, tokens)).toBe(false)
  expect(isRebuild(short, 6 * MINUTE, tokens)).toBe(true)
  const long = stepOf(undefined, 0, { ...tokens, writtenForHour: 150_000, writtenForMinutes: 0 })
  expect(isRebuild(long, 59 * MINUTE, tokens)).toBe(false)
  // A request that only read keeps it.
  const later = stepOf(long, MINUTE, { written: 0, read: 160_000, writtenForHour: 0, writtenForMinutes: 0 })
  expect(isRebuild(later, 60 * MINUTE, tokens)).toBe(false)
  expect(isRebuild(later, 62 * MINUTE, tokens)).toBe(true)
  // Little written, or most of it still there.
  expect(isRebuild(short, HOUR, { ...tokens, written: 5_000, read: 0 })).toBe(false)
  expect(isRebuild(short, HOUR, { ...tokens, read: 160_000 })).toBe(false)
})

test('the table has room in every language, with the longest names cut', () => {
  let held = noteAgents(begin(NO_SPENDING, 1, 0, []), 1, ['a', 'b', 'c'].map((id, i) => ({ ...agent(id, i + 1), name: 'Find every place that reads the settings' })))
  held = addRebuild(held, 'c', 161_000)
  for (const language of LANGUAGE_CODES) {
    for (const columns of [55, 76, 120]) {
      const { heads, rows } = spendingTable(held, 10, 2, columns, wordsIn(language))
      expect([language, columns, widthsOf(rows.map(({ label }) => label), heads, columns) !== null]).toEqual([language, columns, true])
      expect(rows.length).toBe(4)
      expect(rows[1]?.cells).toEqual(['30%', '1× 161k'])
      expect(rows[1]?.label.startsWith('opus · ')).toBe(true)
    }
  }
  expect(modelName('us.anthropic.claude-haiku-5-5-20261001[1m]')).toBe('haiku')
})

test('a text is cut by the cells it takes', () => {
  expect(clipText('short', 5)).toBe('short')
  expect(clipText('too long', 5)).toBe('too…')
  expect(textWidth(clipText('エージェント', 6))).toBeLessThanOrEqual(6)
})

test('the share of the agents is told only of the time it was counted', () => {
  expect(agentsPercent({ mainUsd: 0, agentsUsd: 0 })).toBeNull()
  const words = wordsIn('en')
  // Days of an older version have a cost, and nothing of whose it was.
  expect(agentsLine([{ label: 'Today', tokens: { ...NO_TOKENS, usd: 9 } }], words)).toBeNull()
  expect(agentsLine([{ label: 'Today', tokens: { ...NO_TOKENS, usd: 9, mainUsd: 1, agentsUsd: 3 } }], words)).toBe('Agents: Today 75%')
})
