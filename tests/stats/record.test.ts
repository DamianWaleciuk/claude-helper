import { expect, test } from 'claude-code/testing'

import { recordTokens } from '../../src/features/stats/application/record-tokens'
import type { StatsPorts } from '../../src/features/stats/application/record-tokens'
import type { Hours } from '../../src/features/stats/domain/rhythm'

const ports = (): { ports: StatsPorts; writes: string[]; changed: Hours[] } => {
  const writes: string[] = []
  const changed: Hours[] = []
  return {
    writes,
    changed,
    ports: {
      now: async () => new Date(2026, 0, 10, 9, 30).getTime(),
      changeDays: async () => void writes.push('days'),
      changeHours: async change => {
        writes.push('hours')
        changed.push(change({}))
      },
      changeProjects: async () => void writes.push('projects'),
      project: async () => ({ key: '/work/a', name: 'a' }),
      addToSession: async () => void writes.push('session'),
    },
  }
}

test('what a trimmed output spared is counted in the days, and writes no projects', async () => {
  const { ports: held, writes } = ports()
  await recordTokens(held, { saved: 40 })
  expect(writes).toEqual(['session', 'days'])
})

test('the tokens of a turn are counted in the project too', async () => {
  const { ports: held, writes } = ports()
  await recordTokens(held, { input: 1, saved: 40 })
  expect(writes).toEqual(['session', 'days', 'projects'])
})

test('the cost of a turn is counted in the hour it ended in, and no cost in none', async () => {
  const { ports: held, writes, changed } = ports()
  await recordTokens(held, { input: 5, usd: 0 })
  expect(writes.includes('hours')).toBe(false)
  await recordTokens(held, { usd: 2 })
  expect(changed[0]?.['2026-01-10']?.[9]).toBe(2)
})
