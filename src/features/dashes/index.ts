import type { EngineInterface, On } from 'claude-code'

import { readSettings } from '../../shared/settings/state'
import { RULE, hasDashes, isAuthoring, plainDashes } from './domain/dashes'

const SECTION_ID = 'session-helper:dashes'

async function isOn($: EngineInterface): Promise<boolean> {
  return (await readSettings($)).isPlainDashes
}

/**
 * Claude writes the plain `-` alone: it is told so, and what it writes anyway is put right before anyone reads it. The
 * text an edit looks for is left as it is, as it has to be found in the file.
 */
export const registerDashes = (on: On): void => {
  on('prompt.compose', async ($, e, next) => {
    const composed = await next(e)
    if (!(await isOn($))) return composed

    return { sections: [...composed.sections, { id: SECTION_ID, text: RULE, scope: 'session' as const }] }
  }).catch(($, e, next) => next(e))

  // The answer itself is put right at `turn.step`, in hooks/register.ts (plainStream).
  // A hook here that fails must not fail the call: it goes on as Claude wrote it.
  on('tool.call', { tool: 'Write' }, async ($, e, next) =>
    next(hasDashes(e.content) && (await isOn($)) ? { ...e, content: plainDashes(e.content) } : e)).catch(($, e, next) => next(e))
  on('tool.call', { tool: 'Edit' }, async ($, e, next) =>
    next(hasDashes(e.new_string) && (await isOn($)) ? { ...e, new_string: plainDashes(e.new_string) } : e)).catch(($, e, next) => next(e))
  on('tool.call', { tool: 'NotebookEdit' }, async ($, e, next) =>
    next(hasDashes(e.new_source) && (await isOn($)) ? { ...e, new_source: plainDashes(e.new_source) } : e)).catch(($, e, next) => next(e))
  on('tool.call', { tool: 'Bash' }, async ($, e, next) =>
    next(isAuthoring(e.command) && hasDashes(e.command) && (await isOn($)) ? { ...e, command: plainDashes(e.command) } : e)).catch(($, e, next) => next(e))
  on('tool.call', { tool: 'PowerShell' }, async ($, e, next) =>
    next(isAuthoring(e.command) && hasDashes(e.command) && (await isOn($)) ? { ...e, command: plainDashes(e.command) } : e)).catch(($, e, next) => next(e))
}
