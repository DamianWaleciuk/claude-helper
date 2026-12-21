/** What other features may use of this one. */
import type { EngineInterface, TurnStepChunk, TurnStepResult } from 'claude-code'

import { readSettings } from '../../shared/settings/state'
import { plainDashes } from './domain/dashes'

/** A response as it streams, with plain dashes in its text: what streams is both what is shown and what the transcript keeps. */
export async function* plainStream($: EngineInterface, stream: AsyncGenerator<TurnStepChunk, TurnStepResult>): AsyncGenerator<TurnStepChunk, TurnStepResult> {
  if (!(await readSettings($).then(settings => settings.isPlainDashes, () => false))) return yield* stream
  for (;;) {
    const piece = await stream.next()
    if (piece.done) return { ...piece.value, answer: plainDashes(piece.value.answer) }
    const chunk = piece.value
    yield chunk.kind === 'text' ? { ...chunk, text: plainDashes(chunk.text) } : chunk
  }
}
