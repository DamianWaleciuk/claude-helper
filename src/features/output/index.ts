import type { EngineInterface, On, ToolCallResult } from 'claude-code'

import { readSettings } from '../../shared/settings/state'
import { recordSaved } from '../stats/api'
import { isRunner } from './domain/command'
import { withoutNoise } from './domain/noise'

/** About as many characters make a token. */
const TOKEN_LENGTH = 4

type Shell = 'Bash' | 'PowerShell'

/**
 * Leaves passed tests and progress out of what Claude reads. A command that failed is passed on whole: the engine takes
 * no other answer for it than a refusal, which would say that it never ran.
 */
async function trim<Name extends Shell>($: EngineInterface, command: string, ran: ToolCallResult<Name>): Promise<ToolCallResult<Name>> {
  if (ran.deny !== undefined || ran.isError || !isRunner(command) || !(await readSettings($)).isTrimming) return ran
  const result = ran.result as ToolCallResult<Shell>['result'] & { stdout: string; stderr: string; isImage?: boolean; persistedOutputPath?: string }
  // A long output is in a file already, with only its ends here.
  if (result.isImage || result.persistedOutputPath !== undefined) return ran

  const [stdout, stderr] = [withoutNoise(result.stdout), withoutNoise(result.stderr)]
  const spared = result.stdout.length + result.stderr.length - stdout.length - stderr.length
  if (spared <= 0) return ran
  await recordSaved($, Math.round(spared / TOKEN_LENGTH))

  return { result: { ...result, stdout, stderr }, ...(ran.context ? { context: ran.context } : {}) } as ToolCallResult<Name>
}

export const registerOutput = (on: On): void => {
  on('tool.call', { tool: 'Bash' }, async ($, e, next) => trim($, e.command, await next(e)))
  on('tool.call', { tool: 'PowerShell' }, async ($, e, next) => trim($, e.command, await next(e)))
}
