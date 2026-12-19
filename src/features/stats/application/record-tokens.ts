import { dayOf } from '../../../shared/time'
import { addToDay } from '../domain/tokens'
import type { Days, Tokens } from '../domain/tokens'

export type StatsPorts = {
  now: () => Promise<number>
  /** Safe with other sessions changing the days too. */
  changeDays: (change: (days: Days) => Days) => Promise<void>
  addToSession: (tokens: Partial<Tokens>) => Promise<void>
}

/** Counts the tokens of a turn, an agent's too, or those a trimmed output spared. */
export const recordTokens = async (ports: StatsPorts, tokens: Partial<Tokens>): Promise<void> => {
  const day = dayOf(await ports.now())
  await ports.addToSession(tokens)
  await ports.changeDays(days => addToDay(days, day, tokens))
}
