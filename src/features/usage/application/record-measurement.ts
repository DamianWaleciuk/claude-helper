import type { Context, LimitWindow } from '../domain/usage'
import type { UsagePorts } from './ports'

/** Keeps a fresh measurement; `windows` is null when the limits did not move. */
export const recordMeasurement = async (
  ports: UsagePorts,
  context: Context,
  windows: LimitWindow[] | null,
): Promise<void> => {
  const now = await ports.now()
  await ports.view.setNow(now)
  await ports.view.setContext(context)
  if (windows === null || windows.length === 0) return
  const limits = { takenAt: now, windows }
  await ports.view.updateLimits(() => limits)
  await ports.shared.save(limits)
}
