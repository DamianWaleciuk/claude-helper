/** What Claude does, and what it waits for, as Claude Code names it. */
export type Doing = { status: 'busy' | 'waiting' | 'idle'; waitingFor?: string }
/** What was heard last, and since when it was busy; null before anything was heard. */
export type Heard = { status: Doing['status']; busySince: number | null } | null
export type StateNews = { kind: 'send'; what: 'permission' | 'answer' | 'done' } | { kind: 'cancel' } | null

const PERMISSION = ['permission prompt', 'sandbox request']
const ANSWER = ['input needed', 'goal proposal']

/** A turn that asked on the way still counts from its start. */
export const hear = (heard: Heard, now: Doing, at: number): Heard =>
  now.status === 'idle'
    ? { status: 'idle', busySince: null }
    : { status: now.status, busySince: heard?.busySince ?? (now.status === 'busy' ? at : null) }

export const stateNews = (heard: Heard, now: Doing, at: number, alert: 'off' | 'waiting' | 'all', doneAfterMs: number): StateNews => {
  if (now.status === 'busy') return { kind: 'cancel' }
  if (alert === 'off') return null
  if (now.status === 'waiting') {
    if (now.waitingFor !== undefined && PERMISSION.includes(now.waitingFor)) return { kind: 'send', what: 'permission' }
    if (now.waitingFor !== undefined && ANSWER.includes(now.waitingFor)) return { kind: 'send', what: 'answer' }
    return null
  }
  const since = heard?.busySince
  return alert === 'all' && since != null && at - since >= doneAfterMs ? { kind: 'send', what: 'done' } : null
}
