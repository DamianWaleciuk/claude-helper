import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { Context, Limits } from '../domain/usage'

// The engine lists what a module reads and writes from its source, so the atoms
// stay in the one file that uses them. A write redraws the views that read it.
const limitsAtom = atom({ plugin: 'session-helper', key: 'usageLimits' } as const, null)
const contextAtom = atom({ plugin: 'session-helper', key: 'usageContext' } as const, null)
const nowAtom = atom({ plugin: 'session-helper', key: 'usageNow' } as const, 0)

export async function readUsage($: EngineInterface) {
  return {
    limits: await read($, limitsAtom),
    context: await read($, contextAtom),
    now: await read($, nowAtom),
  }
}

export async function writeNow($: EngineInterface, now: number): Promise<void> {
  await update($, nowAtom, () => now)
}

export async function writeContext($: EngineInterface, context: Context): Promise<void> {
  await update($, contextAtom, () => context)
}

export async function changeLimits(
  $: EngineInterface,
  change: (held: Limits | null) => Limits | null,
): Promise<void> {
  await update($, limitsAtom, held => change(held))
}
