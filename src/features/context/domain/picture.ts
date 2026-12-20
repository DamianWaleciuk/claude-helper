import type { ContextAdvice, ContextItem, ContextPart, ContextPicture } from '../../../../types'
import { nameOf } from '../../../shared/project'
import { ITEMS_SHOWN, ITEMS_WITH_ADVICE, MEMORY_FROM_TOKENS, SERVER_FROM_TOKENS, TOOL_FROM_SHARE } from '../constants'

export type { ContextAdvice, ContextItem, ContextPart, ContextPicture }

/** What is used of the breakdown of Claude Code; all but the categories may be absent. */
export type Breakdown = {
  categories: { id?: string; tokens: number }[]
  mcpTools?: { name: string; serverName: string; tokens: number; isLoaded: boolean }[]
  memoryFiles?: { path: string; tokens: number }[]
  messageBreakdown?: { toolResultTokens: number; toolCallsByType: { name: string; resultTokens: number }[] }
}

const heaviest = <T extends { tokens: number }>(list: T[]): T[] => [...list].sort((a, b) => b.tokens - a.tokens)

/** The parts: rows of the breakdown that sit in the window, by what they hold. */
const partsOf = ({ categories, messageBreakdown }: Breakdown): ContextPart[] => {
  const sum = (...ids: string[]) => categories.filter(c => c.id !== undefined && ids.includes(c.id)).reduce((all, c) => all + c.tokens, 0)
  const results = Math.min(messageBreakdown?.toolResultTokens ?? 0, sum('messages'))
  const parts: ContextPart[] = [
    { id: 'messages', tokens: sum('messages') - results },
    { id: 'toolResults', tokens: results },
    { id: 'systemTools', tokens: sum('system_tools') },
    { id: 'mcp', tokens: sum('mcp_tools', 'mcp_instructions') },
    { id: 'skills', tokens: sum('skills') },
    { id: 'memory', tokens: sum('memory_files') },
    { id: 'agents', tokens: sum('custom_agents') },
    { id: 'system', tokens: sum('system_prompt') },
  ]
  return heaviest(parts.filter(part => part.tokens > 0))
}

type Server = { name: string; tokens: number; isUsed: boolean }

const serversOf = ({ mcpTools = [], messageBreakdown }: Breakdown): Server[] => {
  const called = new Set((messageBreakdown?.toolCallsByType ?? []).map(call => call.name))
  const servers = new Map<string, Server>()
  for (const tool of mcpTools) {
    const server = servers.get(tool.serverName) ?? { name: tool.serverName, tokens: 0, isUsed: false }
    if (tool.isLoaded) server.tokens += tool.tokens
    if (called.has(tool.name)) server.isUsed = true
    servers.set(tool.serverName, server)
  }
  return [...servers.values()]
}

export const pictureOf = (breakdown: Breakdown): ContextPicture => {
  const servers = serversOf(breakdown)
  const calls = breakdown.messageBreakdown?.toolCallsByType ?? []
  const files = (breakdown.memoryFiles ?? []).map(file => ({ name: nameOf(file.path), tokens: file.tokens }))
  const items: ContextItem[] = heaviest([
    ...servers.map(({ name, tokens }): ContextItem => ({ kind: 'server', name, tokens })),
    ...calls.map((call): ContextItem => ({ kind: 'tool', name: call.name, tokens: call.resultTokens })),
    ...files.map((file): ContextItem => ({ kind: 'file', ...file })),
  ]).filter(item => item.tokens > 0)

  const messages = breakdown.categories.filter(c => c.id === 'messages').reduce((all, c) => all + c.tokens, 0)
  const unused = heaviest(servers.filter(server => !server.isUsed && server.tokens >= SERVER_FROM_TOKENS))[0]
  const tool = heaviest(calls.map(call => ({ name: call.name, tokens: call.resultTokens })))[0]
  const memory = files.reduce((all, file) => all + file.tokens, 0)
  const biggest = heaviest(files)[0]

  let advice: ContextAdvice | null = null
  if (unused) advice = { kind: 'unusedServer', name: unused.name, tokens: unused.tokens }
  else if (tool && messages > 0 && tool.tokens > TOOL_FROM_SHARE * messages) advice = { kind: 'heavyTool', ...tool }
  else if (biggest && memory >= MEMORY_FROM_TOKENS) advice = { kind: 'heavyMemory', name: biggest.name, tokens: memory }

  return { parts: partsOf(breakdown), items, advice }
}

/** The items shown: fewer with an advice under them. */
export const shownItems = (picture: ContextPicture, hasAdvice: boolean): ContextItem[] =>
  picture.items.slice(0, hasAdvice ? ITEMS_WITH_ADVICE : ITEMS_SHOWN)
