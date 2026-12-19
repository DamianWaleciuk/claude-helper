import { newest } from '../domain/usage'
import type { UsagePorts } from './ports'

/** Moves the countdown on and picks up what other sessions measured. */
export const refreshUsage = async (ports: UsagePorts): Promise<void> => {
  const now = await ports.now()
  const { context, limits } = await ports.measure()
  const shared = await ports.shared.load()
  await ports.view.setContext(context)
  await ports.view.updateLimits(held => newest(newest(held, limits), shared))
  await ports.view.setNow(now)
}
