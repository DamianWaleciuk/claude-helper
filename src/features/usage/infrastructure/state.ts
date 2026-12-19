import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { Account } from '../domain/account'
import type { Agent, Context, Limits } from '../domain/usage'

// The engine lists what a module reads and writes from its source, so the atoms
// stay in the one file that uses them. A write draws the views again, so a value
// that did not change is not written. Change a `shape` with the fields of its value:
// what an older version of the code put there outlives a reload.
const limitsAtom = atom({ plugin: 'session-helper', key: 'usageLimits' } as const, null, { shape: 'limits-1' })
const contextAtom = atom({ plugin: 'session-helper', key: 'usageContext' } as const, null, { shape: 'context-2' })
const agentsAtom = atom({ plugin: 'session-helper', key: 'usageAgents' } as const, [], { shape: 'agents-1' })
const accountAtom = atom({ plugin: 'session-helper', key: 'usageAccount' } as const, null, { shape: 'account-1' })
const nowAtom = atom({ plugin: 'session-helper', key: 'usageNow' } as const, 0)
const elapsedAtom = atom({ plugin: 'session-helper', key: 'usageElapsed' } as const, null)

const isSame = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export async function readUsage($: EngineInterface) {
  const account = await read($, accountAtom)
  return {
    limits: await read($, limitsAtom),
    context: await read($, contextAtom),
    agents: await read($, agentsAtom),
    plan: account?.plan ?? null,
    /** None where the account has no limit of its own for a model. */
    models: account?.models ?? [],
    now: await read($, nowAtom),
    elapsed: await read($, elapsedAtom),
  }
}

export async function writeNow($: EngineInterface, now: number): Promise<void> {
  if ((await read($, nowAtom)) !== now) await update($, nowAtom, () => now)
}

export async function writeElapsed($: EngineInterface, elapsed: number): Promise<void> {
  if ((await read($, elapsedAtom)) !== elapsed) await update($, elapsedAtom, () => elapsed)
}

export async function writeContext($: EngineInterface, context: Context): Promise<void> {
  if (!isSame(await read($, contextAtom), context)) await update($, contextAtom, () => context)
}

export async function writeAgents($: EngineInterface, agents: Agent[]): Promise<void> {
  if (!isSame(await read($, agentsAtom), agents)) await update($, agentsAtom, () => agents)
}

export async function writeAccount($: EngineInterface, account: Account | null): Promise<void> {
  if (!isSame(await read($, accountAtom), account)) await update($, accountAtom, () => account)
}

export async function changeLimits(
  $: EngineInterface,
  change: (held: Limits | null) => Limits | null,
): Promise<void> {
  const held = await read($, limitsAtom)
  if (!isSame(held, change(held))) await update($, limitsAtom, now => change(now))
}
