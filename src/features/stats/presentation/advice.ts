import type { Words } from '../../../shared/i18n'
import { shortTokens } from '../../../shared/i18n/tokens'
import type { Advice } from '../domain/advice'

/** The advice in the person's words. */
export const adviceText = (advice: Advice, words: Words): string => {
  switch (advice.kind) {
    case 'rebuilt': return words.adviceRebuilt.replace('{tokens}', () => shortTokens(advice.tokens))
    case 'agents': return words.adviceAgents.replace('{percent}', () => String(advice.percent))
    case 'project': return words.adviceProject.replace('{name}', () => advice.name).replace('{percent}', () => String(advice.percent))
    case 'grew': return words.adviceGrew.replace('{percent}', () => String(advice.percent))
    case 'trimmingOff': return words.adviceTrimming
  }
}
