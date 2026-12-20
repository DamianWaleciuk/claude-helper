import { expect, test } from 'claude-code/testing'

import { hear, stateNews } from '../../src/features/alerts/domain/state'
import type { Heard } from '../../src/features/alerts/domain/state'
import { isUnjudged, stuckNews } from '../../src/features/alerts/domain/stuck'

const MIN = 60_000
const busy: Heard = { status: 'busy', busySince: 0 }

test('a turn that took long enough ends in news, and a short one does not', () => {
  expect(stateNews(busy, { status: 'idle' }, MIN, 'all', MIN)).toEqual({ kind: 'send', what: 'done' })
  expect(stateNews(busy, { status: 'idle' }, MIN - 1, 'all', MIN)).toBeNull()
  expect(stateNews(busy, { status: 'idle' }, MIN, 'waiting', MIN)).toBeNull()
})

test('idle with nothing heard, or after idle, tells nothing', () => {
  expect(stateNews(null, { status: 'idle' }, 10 * MIN, 'all', MIN)).toBeNull()
  expect(stateNews({ status: 'idle', busySince: null }, { status: 'idle' }, 10 * MIN, 'all', MIN)).toBeNull()
})

test('what it waits for tells consent from an answer, and the rest is not news', () => {
  const waits = (waitingFor?: 'permission prompt' | 'sandbox request' | 'input needed' | 'goal proposal' | 'dialog open' | 'worker request') =>
    stateNews(busy, { status: 'waiting', waitingFor }, 0, 'waiting', MIN)
  for (const one of ['permission prompt', 'sandbox request'] as const) expect(waits(one)).toEqual({ kind: 'send', what: 'permission' })
  for (const one of ['input needed', 'goal proposal'] as const) expect(waits(one)).toEqual({ kind: 'send', what: 'answer' })
  for (const one of ['dialog open', 'worker request', undefined] as const) expect(waits(one)).toBeNull()
})

test('with alerts off nothing is sent, but a new turn always cancels', () => {
  expect(stateNews(busy, { status: 'waiting', waitingFor: 'permission prompt' }, 0, 'off', MIN)).toBeNull()
  expect(stateNews(busy, { status: 'idle' }, 5 * MIN, 'off', MIN)).toBeNull()
  for (const alert of ['off', 'waiting', 'all'] as const) expect(stateNews(null, { status: 'busy' }, 0, alert, MIN)).toEqual({ kind: 'cancel' })
})

test('hear keeps when a turn began, through a question on the way', () => {
  const idle: Heard = { status: 'idle', busySince: null }
  expect(hear(idle, { status: 'busy' }, 7)).toEqual({ status: 'busy', busySince: 7 })
  expect(hear(null, { status: 'busy' }, 7)).toEqual({ status: 'busy', busySince: 7 })
  expect(hear({ status: 'busy', busySince: 3 }, { status: 'busy' }, 7)).toEqual({ status: 'busy', busySince: 3 })
  expect(hear({ status: 'busy', busySince: 3 }, { status: 'waiting' }, 7)).toEqual({ status: 'waiting', busySince: 3 })
  expect(hear({ status: 'waiting', busySince: 3 }, { status: 'busy' }, 7)).toEqual({ status: 'busy', busySince: 3 })
  expect(hear({ status: 'busy', busySince: 3 }, { status: 'idle' }, 7)).toEqual({ status: 'idle', busySince: null })
})

test('only the classifier giving no verdict is a call it could not judge', () => {
  expect(isUnjudged({ decision: 'ask' })).toBe(true)
  expect(isUnjudged({ decision: 'allow' })).toBe(false)
  expect(isUnjudged({ decision: 'deny' })).toBe(false)
  expect(isUnjudged({ decision: 'ask', plugin: 'x' })).toBe(false)
})

test('an outage is told once, and ends when the classifier judges', () => {
  expect(stuckNews(false, { decision: 'ask' })).toEqual({ isTold: true, isStuck: true })
  expect(stuckNews(true, { decision: 'ask' })).toEqual({ isTold: false, isStuck: true })
  expect(stuckNews(true, { decision: 'allow' })).toEqual({ isTold: false, isStuck: false })
  expect(stuckNews(true, { decision: 'deny' })).toEqual({ isTold: false, isStuck: false })
  expect(stuckNews(false, { decision: 'allow' })).toEqual({ isTold: false, isStuck: false })
})

test('a verdict of a plugin neither starts nor ends an outage', () => {
  expect(stuckNews(false, { decision: 'ask', plugin: 'x' })).toEqual({ isTold: false, isStuck: false })
  expect(stuckNews(true, { decision: 'ask', plugin: 'x' })).toEqual({ isTold: false, isStuck: true })
  expect(stuckNews(true, { decision: 'allow', plugin: 'x' })).toEqual({ isTold: false, isStuck: true })
  expect(stuckNews(true, { decision: 'deny', plugin: 'x' })).toEqual({ isTold: false, isStuck: true })
})
