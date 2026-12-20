import { expect, test } from 'claude-code/testing'

import { recordTokens } from '../../src/features/stats/application/record-tokens'
import type { StatsPorts } from '../../src/features/stats/application/record-tokens'

const ports = (): { ports: StatsPorts; writes: string[] } => {
  const writes: string[] = []
  return {
    writes,
    ports: {
      now: async () => Date.UTC(2026, 0, 10),
      changeDays: async () => void writes.push('days'),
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
