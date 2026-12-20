import { NOTE_MAX_AGE } from '../constants'

export type Note = { text: string; at: number; isUsed: boolean; isTold: boolean }
/** By the key of the project. */
export type Notes = Record<string, Note>

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

/** What the store holds, whatever an older version left in it: what is not a note is dropped. */
export const parseNotes = (saved: unknown): Notes => {
  if (!isRecord(saved)) return {}
  const notes: Notes = {}
  for (const [key, one] of Object.entries(saved)) {
    if (!isRecord(one) || typeof one.text !== 'string' || typeof one.at !== 'number' || !Number.isFinite(one.at)) continue
    notes[key] = { text: one.text, at: one.at, isUsed: one.isUsed === true, isTold: one.isTold === true }
  }
  return notes
}

/** The note to offer: not used, and no older than `NOTE_MAX_AGE`. */
export const freshNote = (notes: Notes, key: string, now: number): Note | null => {
  const one = Object.hasOwn(notes, key) ? notes[key] : undefined
  return one === undefined || one.isUsed || now - one.at > NOTE_MAX_AGE ? null : one
}

/** Notes too old to offer are dropped as another is written. */
export const withNote = (notes: Notes, key: string, text: string, now: number): Notes => {
  const kept = Object.fromEntries(Object.entries(notes).filter(([other, one]) => other !== key && now - one.at <= NOTE_MAX_AGE))

  return { ...kept, [key]: { text, at: now, isUsed: false, isTold: false } }
}
