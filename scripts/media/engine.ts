/** What the plugin imports from 'claude-code' while its pictures are made: values kept on the host of the picture. */
type Atom = { ref: { key: string }; initial: unknown }
type Holder = { held: Map<string, unknown> }

export const atom = (ref: Atom['ref'], initial: unknown): Atom => ({ ref, initial })
export const read = async ($: Holder, { ref, initial }: Atom): Promise<unknown> => ($.held.has(ref.key) ? $.held.get(ref.key) : initial)
export const update = async ($: Holder, one: Atom, change: (held: unknown) => unknown): Promise<void> => {
  $.held.set(one.ref.key, change(await read($, one)))
}
