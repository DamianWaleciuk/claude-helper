import { expect, test } from 'claude-code/testing'

import { ITEMS_SHOWN, ITEMS_WITH_ADVICE } from '../../src/features/context/constants'
import { pictureOf, shownItems } from '../../src/features/context/domain/picture'
import type { Breakdown } from '../../src/features/context/domain/picture'
import { LANGUAGE_CODES } from '../../src/shared/i18n/languages'
import { wordsIn } from '../../src/shared/i18n'

const tool = (serverName: string, name: string, tokens: number, isLoaded = true) => ({ serverName, name: `mcp__${serverName}__${name}`, tokens, isLoaded })

/** Messages 90k (results 62k: Bash 50k, Read 12k), two servers, two memory files, free space and a buffer. */
const made = (change: (b: Breakdown) => void = () => undefined): Breakdown => {
  const breakdown: Breakdown = {
    categories: [
      { id: 'system_prompt', tokens: 0 },
      { id: 'system_tools', tokens: 15_000 },
      { id: 'mcp_tools', tokens: 22_000 },
      { id: 'mcp_instructions', tokens: 0 },
      { id: 'mcp_tools_deferred', tokens: 9_000 },
      { id: 'skills', tokens: 3_000 },
      { id: 'memory_files', tokens: 2_000 },
      { id: 'messages', tokens: 90_000 },
      { id: 'free_space', tokens: 700_000 },
      { id: 'autocompact_buffer', tokens: 33_000 },
    ],
    mcpTools: [
      tool('linear', 'a', 6_000), tool('linear', 'b', 6_000), tool('linear', 'c', 6_000),
      tool('github', 'issue', 4_000),
    ],
    memoryFiles: [{ path: 'C:\\work\\app\\CLAUDE.md', tokens: 1_200 }, { path: '/home/me/.claude/CLAUDE.md', tokens: 800 }],
    messageBreakdown: {
      toolResultTokens: 62_000,
      toolCallsByType: [
        { name: 'Bash', resultTokens: 50_000 },
        { name: 'Read', resultTokens: 12_000 },
        { name: 'mcp__github__issue', resultTokens: 0 },
      ],
    },
  }
  change(breakdown)
  return breakdown
}

test('the parts, heaviest first, the items by name, and the one advice', () => {
  const picture = pictureOf(made())
  expect(picture.parts).toEqual([
    { id: 'toolResults', tokens: 62_000 },
    { id: 'messages', tokens: 28_000 },
    { id: 'mcp', tokens: 22_000 },
    { id: 'systemTools', tokens: 15_000 },
    { id: 'skills', tokens: 3_000 },
    { id: 'memory', tokens: 2_000 },
  ])
  expect(picture.items[0]).toEqual({ kind: 'tool', name: 'Bash', tokens: 50_000 })
  expect(picture.items.map(item => item.name)).toEqual(['Bash', 'linear', 'Read', 'github', 'CLAUDE.md', 'CLAUDE.md'])
  expect(picture.advice).toEqual({ kind: 'unusedServer', name: 'linear', tokens: 18_000 })
})

test('the other advice, in their order', () => {
  const called = made(b => b.messageBreakdown?.toolCallsByType.push({ name: 'mcp__linear__a', resultTokens: 100 }))
  expect(pictureOf(called).advice).toEqual({ kind: 'heavyTool', name: 'Bash', tokens: 50_000 })
  const light = made(b => {
    b.messageBreakdown?.toolCallsByType.push({ name: 'mcp__linear__a', resultTokens: 100 })
    b.messageBreakdown!.toolCallsByType[0]!.resultTokens = 44_000
  })
  expect(pictureOf(light).advice).toBeNull()
  const memory = made(b => {
    b.messageBreakdown?.toolCallsByType.push({ name: 'mcp__linear__a', resultTokens: 100 })
    b.messageBreakdown!.toolCallsByType[0]!.resultTokens = 44_000
    b.memoryFiles = [{ path: '/a/CLAUDE.md', tokens: 7_000 }, { path: '/a/rules/big.md', tokens: 3_000 }]
  })
  expect(pictureOf(memory).advice).toEqual({ kind: 'heavyMemory', name: 'CLAUDE.md', tokens: 10_000 })
})

test('a tool of a server that is not loaded is not counted', () => {
  const picture = pictureOf(made(b => {
    b.mcpTools = [tool('linear', 'a', 6_000), tool('linear', 'b', 9_000, false), tool('github', 'issue', 4_000)]
  }))
  expect(picture.items.find(item => item.name === 'linear')?.tokens).toBe(6_000)
  // 6k is over the line of an unused server, 9k not loaded would have made it 15k.
  expect(picture.advice).toEqual({ kind: 'unusedServer', name: 'linear', tokens: 6_000 })
})

test('an empty breakdown is an empty picture', () => {
  expect(pictureOf({ categories: [] })).toEqual({ parts: [], items: [], advice: null })
})

// Review Focus: a breakdown with its optional parts absent (messageBreakdown, mcpTools, skills): the picture has what there is, no advice, no throw.
test('a breakdown with its optional parts absent has what there is, and no advice', () => {
  const picture = pictureOf({ categories: [{ id: 'messages', tokens: 5_000 }, { id: 'system_prompt', tokens: 3_000 }] })
  expect(picture).toEqual({ parts: [{ id: 'messages', tokens: 5_000 }, { id: 'system', tokens: 3_000 }], items: [], advice: null })
})

test('fewer items are shown under an advice', () => {
  const many = pictureOf(made(b => {
    b.memoryFiles = [{ path: '/a/x.md', tokens: 1 }, { path: '/a/y.md', tokens: 2 }]
  }))
  expect(shownItems({ ...many, items: [...many.items, ...many.items] }, false).length).toBe(ITEMS_SHOWN)
  expect(shownItems({ ...many, items: [...many.items, ...many.items] }, true).length).toBe(ITEMS_WITH_ADVICE)
  expect(ITEMS_SHOWN).toBe(5)
  expect(ITEMS_WITH_ADVICE).toBe(3)
})

test('the words of the advice keep their places in every language', () => {
  for (const code of LANGUAGE_CODES) {
    const words = wordsIn(code)
    for (const text of [words.adviceServer, words.adviceTool, words.adviceMemory]) expect(text).toContain('{tokens}')
    for (const text of [words.adviceServer, words.adviceTool, words.adviceMemory]) expect(text).toContain('{name}')
  }
})
