import type { On } from 'claude-code'

import { readSettings } from '../../shared/settings/state'
import { instructionsFor } from './domain/instructions'

/** Tells a compaction of the conversation what to keep. The summary itself stays Claude Code's. */
export const registerCompaction = (on: On): void => {
  on('session.compact', async ($, e, next) => {
    if (e.agentId !== undefined || !(await readSettings($)).isKeeping) return next(e)

    return next({ ...e, instructions: instructionsFor(e.instructions) })
    // A conversation that is full has to be compacted, whatever fails here.
  }).catch(($, e, next) => next(e))
}
