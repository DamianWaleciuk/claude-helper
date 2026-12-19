import type { LimitWindow } from '../domain/usage'
import type { MeasuredContext, UsagePorts } from './ports'

/** Keeps a fresh measurement; `windows` is null when the limits did not move. */
export const recordMeasurement = async (
  ports: UsagePorts,
  context: MeasuredContext,
  windows: LimitWindow[] | null,
): Promise<void> => {
  await ports.view.setContext({ ...context, compactAt: await ports.compactAt() })
  if (windows === null || windows.length === 0) return
  const limits = { takenAt: await ports.now(), windows }
  await ports.view.updateLimits(() => limits)
  await ports.shared.save(limits)
}
