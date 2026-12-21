/** What other features may use of this one. */
import type { EngineInterface, ModelUsage, TurnUsage } from 'claude-code'

import { wordsIn } from '../../shared/i18n'
import { readSettings } from '../../shared/settings/state'
import { dayOf } from '../../shared/time'
import { recordTokens } from './application/record-tokens'
import { adviceOf } from './domain/advice'
import { readProjects, readTokens, statsPorts, takeCost, toTokens } from './infrastructure/engine'
import { noteStep } from './infrastructure/steps'
import { adviceText } from './presentation/advice'

/** Counts tokens Claude was spared. Counting never fails what it counts. */
export async function recordSaved($: EngineInterface, saved: number): Promise<void> {
  await recordTokens(statsPorts($), { saved }).catch(() => undefined)
}

/** Notes a step of a turn, begun at `at` (the cache lives from the start of a request), to see an expired cache. */
export async function stepCounted($: EngineInterface, agentId: string | undefined, at: number, usage: TurnUsage | null): Promise<void> {
  if (usage) await noteStep($, agentId, at, usage).catch(() => undefined)
}

/** Counts the tokens of a turn that is complete. */
export async function turnCounted($: EngineInterface, e: { usage?: ModelUsage }): Promise<void> {
  if (e.usage) await recordTokens(statsPorts($), { ...toTokens(e.usage), ...(await takeCost($)) })
}

/** The one advice of the week in the person's language; null with none, or with the advice turned off. */
export async function readAdvice($: EngineInterface): Promise<string | null> {
  const { language, isTrimming, hasAdvice } = await readSettings($)
  if (!hasAdvice) return null
  const { days } = await readTokens($)
  const advice = adviceOf(days, await readProjects($), dayOf(await $.clock.now()), isTrimming)
  return advice === null ? null : adviceText(advice, wordsIn(language))
}
