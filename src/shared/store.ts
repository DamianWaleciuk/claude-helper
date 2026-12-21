import type { EngineInterface } from 'claude-code'

/** Sessions may write together; each try is lost to one of them at most. */
const TRIES = 20

/** Changes what the store holds under a key, trying again where another session changed it first. */
export async function changeStored<T>($: EngineInterface, key: string, parse: (saved: unknown) => T, change: (held: T) => T): Promise<void> {
  for (let i = 0; i < TRIES; i += 1) {
    const { value, version } = await $.store.get(key, { isVersioned: true })
    const { isSet } = await $.store.set(key, change(parse(value)), { ifVersion: version })
    if (isSet) return
  }
}
