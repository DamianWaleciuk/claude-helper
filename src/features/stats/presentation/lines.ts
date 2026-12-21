import type { Words } from '../../../shared/i18n'
import { shareOfTokens, shortTokens } from '../../../shared/i18n/tokens'
import { countdown } from '../../../shared/time'
import type { Context, Pace } from '../../usage/api'

/** `45k / 200k` */
export const amountLine = ({ tokens, window }: Context): string =>
  `${tokens === null ? '-' : shortTokens(tokens)} / ${shortTokens(window)}`

/** `Auto-compact at 84% · 167k (122k left)` */
export const compactLine = ({ tokens, window, compactAt }: Context, words: Words): string => {
  if (compactAt === null) return words.autoCompactOff
  const left = tokens === null ? '' : ` (${shortTokens(Math.max(0, compactAt - tokens))} ${words.left})`
  return `${words.autoCompactAt} ${shareOfTokens(compactAt, window)}${left}`
}

export const paceLine = (pace: Pace, now: number, words: Words): string => {
  if (pace.kind === 'early') return words.tooEarly
  return pace.kind === 'lasts' ? words.lastsUntilReset : `${words.runsOutIn} ${countdown(pace.at - now)}`
}
