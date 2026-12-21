import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import { isAuthoring, plainDashes } from '../../src/features/dashes/domain/dashes'

const EM = '\u2014'
const EN = '\u2013'

test('every dash but the plain one becomes the plain one', () => {
  expect(plainDashes(`a ${EM} b ${EN} c \u2011 d \u2212 e \u2012 f \u2015 g \u2010 h`)).toBe('a - b - c - d - e - f - g - h')
  expect(plainDashes('a - b -- c')).toBe('a - b -- c')
})

test('only commands that write text where it stays are put right', () => {
  for (const command of ['git commit -m "x"', 'git -C ../other commit -m "x"', 'git -c user.name=x commit -m "x"', 'git add . && git commit -F -', 'git tag -a v1 -m "x"', 'gh pr create --title x', 'gh issue comment 3 -b x'])
    expect([command, isAuthoring(command)]).toEqual([command, true])
  for (const command of [`grep -rn "${EM}" src`, 'git log', 'git diff', `echo "${EM}"`, 'gh pr view 3'])
    expect([command, isAuthoring(command)]).toEqual([command, false])
})

const run = (on: On, held: Record<string, unknown> = {}) => {
  mock.clock(on)
  mock.store(on)
  on('state.get', (_, e, next) => (e.key === 'settings' ? ({ value: { value: held, version: 1 } } as never) : next(e)))
  const called: Record<string, unknown>[] = []
  on('tool.call', (_, e) => {
    called.push(e as never)
    return { result: {} } as never
  })
  return called
}

test('what Claude writes to a file has plain dashes, and an edit still finds its text', async ($, on) => {
  const called = run(on)
  await $.tool.call({ tool: 'Write', file_path: '/a.md', content: `one ${EM} two` })
  await $.tool.call({ tool: 'Edit', file_path: '/a.md', old_string: `one ${EM} two`, new_string: `one ${EN} three` })
  await $.tool.call({ tool: 'Bash', command: `git commit -m "fix ${EM} now"` })
  await $.tool.call({ tool: 'Bash', command: `grep -n "${EM}" a.md` })
  expect(called.map(e => e.content ?? e.new_string ?? e.command)).toEqual(['one - two', 'one - three', 'git commit -m "fix - now"', `grep -n "${EM}" a.md`])
  expect(called[1]?.old_string).toBe(`one ${EM} two`)
})

test('the answer that streams has plain dashes', async ($, on) => {
  run(on)
  on('turn.step', async function* (_, e) {
    yield { kind: 'text', index: 0, text: `Done ${EM} ` } as never
    yield { kind: 'text', index: 0, text: `all ${EN} well` } as never
    return { turnId: e.turnId, index: e.index, answer: `Done ${EM} all ${EN} well`, toolUses: [], stopReason: 'end_turn', usage: null } as never
  })
  const shown: string[] = []
  const stream = $.turn.step({ turnId: 't', index: 0, model: 'm', messageCount: 1 })
  for (;;) {
    const piece = await stream.next()
    if (piece.done) {
      expect(piece.value.answer).toBe('Done - all - well')
      break
    }
    if (piece.value.kind === 'text') shown.push(piece.value.text)
  }
  expect(shown.join('')).toBe('Done - all - well')
})

const COMPOSE = { model: 'm', promptModel: 'm', surfaces: [], tools: [], outputStyle: null, traits: [] }

test('Claude is told the rule at the end of its system prompt', async ($, on) => {
  run(on)
  on('prompt.compose', () => ({ sections: [{ id: 'core', text: 'You are Claude.', scope: 'shared' as const }] }))
  const { sections } = await $.prompt.compose(COMPOSE)
  expect(sections.map(({ id, scope }) => `${id} ${scope}`)).toEqual(['core shared', 'session-helper:dashes session'])
  expect(sections[1]?.text).toContain('plain hyphen-minus')
})

test('nothing is touched where it is off', async ($, on) => {
  const called = run(on, { isPlainDashes: false })
  on('prompt.compose', () => ({ sections: [] }))
  await $.tool.call({ tool: 'Write', file_path: '/a.md', content: `one ${EM} two` })
  expect(called[0]?.content).toBe(`one ${EM} two`)
  expect((await $.prompt.compose(COMPOSE)).sections).toEqual([])
})
