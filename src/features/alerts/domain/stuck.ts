// Under Code Mode's opt-in a server-judged script call answers `ask` as the normal case, so this may toast there too; nothing in the event tells the two apart.
/** `ask` from the classifier (no plugin named) says it gave no verdict; an `ask` of a plugin is that plugin's own choice. */
export const isUnjudged = (verdict: { decision: string; plugin?: string }): boolean =>
  verdict.decision === 'ask' && verdict.plugin === undefined

/** The classifier gave a verdict of its own: the outage, if there was one, is over. A plugin's verdict says nothing of it. */
const isJudged = (verdict: { decision: string; plugin?: string }): boolean =>
  verdict.plugin === undefined && verdict.decision !== 'ask'

/** One word per outage: told at the first call it could not judge, and not again until the classifier judges. */
export const stuckNews = (isStuck: boolean, verdict: { decision: string; plugin?: string }): { isTold: boolean; isStuck: boolean } => {
  if (isUnjudged(verdict)) return { isTold: !isStuck, isStuck: true }
  return { isTold: false, isStuck: isJudged(verdict) ? false : isStuck }
}
