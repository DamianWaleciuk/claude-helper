/** 999, 45k, 1.2M */
export const shortTokens = (n: number): string => {
  if (n >= 999_500) return `${Number((n / 1_000_000).toFixed(1))}M`
  return n >= 1000 ? `${Math.round(n / 1000)}k` : String(n)
}

/** `84% · 167k`: what part of the context window the tokens are. */
export const shareOfTokens = (tokens: number, window: number): string =>
  window > 0 ? `${Math.round((tokens / window) * 100)}% · ${shortTokens(tokens)}` : shortTokens(tokens)
