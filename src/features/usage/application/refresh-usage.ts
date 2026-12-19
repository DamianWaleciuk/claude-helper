import { MINUTE } from '../../../shared/time'
import { ACCOUNT_MAX_AGE } from '../constants'
import { newest } from '../domain/usage'
import type { UsagePorts } from './ports'

const toMinute = (ms: number) => Math.floor(ms / MINUTE) * MINUTE

/** Moves the countdown on and picks up what agents and other sessions did. */
export const refreshUsage = async (ports: UsagePorts): Promise<void> => {
  const now = await ports.now()
  const { startedAt, context, limits } = await ports.measure()
  const held = await ports.view.context()
  const isKnown = held !== null && held.window === context.window
  await ports.view.setContext({ ...context, compactAt: isKnown ? held.compactAt : await ports.compactAt() })
  await ports.view.setAgents(await ports.agents())
  const shared = await ports.shared.load()
  const saved = await ports.account.load()
  const account = saved !== null && now - saved.takenAt <= ACCOUNT_MAX_AGE ? saved : null
  await ports.view.setAccount(account)
  const told = account && { takenAt: account.takenAt, windows: account.windows }
  await ports.view.updateLimits(before => newest(newest(newest(before, limits), shared), told))
  // To the minute, as it is shown: nothing is drawn again in between.
  await ports.view.setNow(toMinute(now))
  await ports.view.setElapsed(toMinute(now - startedAt))
}
