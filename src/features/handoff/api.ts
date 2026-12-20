import type { EngineInterface } from 'claude-code'

import { wordsIn } from '../../shared/i18n'
import { projectOf } from '../../shared/project'
import { readSettings } from '../../shared/settings/state'
import { HANDOFF_PROMPT, RETRY_DELAY_MS, TICK_MS, TOAST_MS } from './constants'
import { freshNote, withNote } from './domain/note'
import { changeNotes, readNotes } from './infrastructure/store'

/** The next turn of the main loop is the note, as `/limits handoff` asked. */
let isAsked = false

/** Asks Claude for the note; what the command answers. */
export async function askHandoff($: EngineInterface): Promise<string> {
  const words = wordsIn((await readSettings($)).language)
  // A turn that runs would be the one saved as the note: the person asks again when Claude is idle.
  if ((await $.session.info().catch(() => undefined))?.state?.status === 'busy') return words.handoffBusy
  isAsked = true
  // From the command, with the person's words for it, the prompt is queued and counts as theirs.
  const sent = await $.prompt.submit({ text: HANDOFF_PROMPT, consent: 'Typed /limits handoff' }).catch(() => undefined)
  if (sent?.drop !== undefined) {
    isAsked = false

    return words.handoffNone
  }
  // Where the engine does not take it from the command (a run by another plugin), it goes on the next tick, as a prompt of its own.
  if (sent === undefined) {
    $.clock.after(RETRY_DELAY_MS, () => {
      void $.prompt
        .submit({ text: HANDOFF_PROMPT })
        .then(result => {
          if (result.drop !== undefined) isAsked = false
        })
        .catch(() => {
          isAsked = false
        })
    })
  }

  return words.handoffAsked
}

/** Puts the note in the prompt box; what the command answers. */
export async function resumeHandoff($: EngineInterface): Promise<string> {
  const words = wordsIn((await readSettings($)).language)
  const { key } = await projectOf($)
  const note = key === '' ? null : freshNote(await readNotes($), key, await $.clock.now())
  if (note === null) return words.handoffMissing
  const { isFilled } = await $.prompt.fill({ text: note.text })
  if (!isFilled) return words.noRoom
  await changeNotes($, held => (held[key] === undefined ? held : { ...held, [key]: { ...held[key], isUsed: true } }))

  return words.handoffFilled
}

/** The answer of the turn that follows the ask is the note; an agent's turn, an abort or an empty answer saves nothing. */
export async function handoffTurned($: EngineInterface, e: { agentId?: string; answer: string; isAborted: boolean }): Promise<void> {
  if (!isAsked || e.agentId !== undefined) return
  isAsked = false
  const words = wordsIn((await readSettings($)).language)
  const { key } = await projectOf($)
  if (e.isAborted || e.answer.trim() === '' || key === '') {
    $.ui.toast(words.handoffNone, { timeoutMs: TOAST_MS })
    return
  }
  const now = await $.clock.now()
  await changeNotes($, held => withNote(held, key, e.answer.trim(), now))
  $.ui.toast(words.handoffSaved, { timeoutMs: TOAST_MS })
}

/** A new conversation in a project with a fresh note hears of it once. */
export async function startHandoff($: EngineInterface): Promise<void> {
  let isDone = false
  const look = async () => {
    if (isDone || (await $.session.surfaces()).length === 0) return
    isDone = true
    const { language, hasHandoff } = await readSettings($)
    if (!hasHandoff) return
    const { key } = await projectOf($)
    if (key === '') return
    const now = await $.clock.now()
    const note = freshNote(await readNotes($), key, now)
    if (note === null || note.isTold) return
    // Of the windows that look together, the one whose change flips the flag tells it.
    let isClaimed = false
    await changeNotes($, held => {
      const one = held[key]
      isClaimed = one !== undefined && one.at === note.at && !one.isTold
      return one !== undefined && isClaimed ? { ...held, [key]: { ...one, isTold: true } } : held
    })
    if (isClaimed) $.ui.toast(wordsIn(language).handoffWaiting, { timeoutMs: TOAST_MS })
  }
  $.clock.every(TICK_MS, () => void look().catch(() => undefined))
}
