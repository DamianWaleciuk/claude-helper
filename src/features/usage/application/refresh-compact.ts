import type { UsagePorts } from './ports'

/** Finds anew where auto-compact runs, after its setting changed. */
export const refreshCompact = async ({ view, compactAt }: UsagePorts): Promise<void> => {
  const held = await view.context()
  if (held !== null) await view.setContext({ ...held, compactAt: await compactAt() })
}
