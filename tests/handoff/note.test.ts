import { expect, test } from 'claude-code/testing'

import { DAY } from '../../src/shared/time'
import { freshNote, parseNotes, withNote } from '../../src/features/handoff/domain/note'

const NOW = 100 * DAY
const note = (age: number, isUsed = false) => ({ text: 'n', at: NOW - age, isUsed, isTold: false })

test('freshNote gives a note of 6 days, and nothing for 8 days, a used note or another project', () => {
  expect(freshNote({ a: note(6 * DAY) }, 'a', NOW)?.text).toBe('n')
  expect(freshNote({ a: note(8 * DAY) }, 'a', NOW)).toBeNull()
  expect(freshNote({ a: note(DAY, true) }, 'a', NOW)).toBeNull()
  expect(freshNote({ a: note(DAY) }, 'b', NOW)).toBeNull()
})

test('withNote replaces the note of the project and drops other notes that are too old', () => {
  const held = { a: note(DAY, true), b: note(8 * DAY), c: note(6 * DAY) }
  const next = withNote(held, 'a', 'new', NOW)
  expect(next.a).toEqual({ text: 'new', at: NOW, isUsed: false, isTold: false })
  expect(next.b).toBeUndefined()
  expect(next.c).toEqual(held.c)
})

// Review Focus: a store an older version left reads as nothing, and nothing throws.
test('parseNotes reads damaged values as nothing', () => {
  for (const bad of [null, undefined, 'x', 5, [], { a: { text: 5 } }, { a: null }, { a: { text: 'x', at: 'y' } }]) expect(parseNotes(bad)).toEqual({})
  expect(parseNotes({ a: { text: 'x', at: 1, isUsed: true, isTold: true }, b: { text: 5 } })).toEqual({ a: { text: 'x', at: 1, isUsed: true, isTold: true } })
  expect(parseNotes({ a: { text: 'x', at: 1 } })).toEqual({ a: { text: 'x', at: 1, isUsed: false, isTold: false } })
})
