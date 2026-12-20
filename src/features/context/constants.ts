/** An MCP server that no call used is worth telling from this many tokens of its loaded tools. */
export const SERVER_FROM_TOKENS = 5_000
/** A tool whose results are over this share of the conversation is worth telling. */
export const TOOL_FROM_SHARE = 0.5
/** Memory files together are worth telling from this many tokens. */
export const MEMORY_FROM_TOKENS = 10_000
/** The items under the parts: fewer with an advice, so that all of it stands in 14 lines of VS Code. */
export const ITEMS_SHOWN = 5
export const ITEMS_WITH_ADVICE = 3
/**
 * Narrow, the card stands alone with the advice under the bar and no items: of 14 lines of VS Code, the frame takes 3,
 * the bar 1, the advice 2 where it wraps, and one line for each part left.
 */
export const PARTS_NARROW = 6
