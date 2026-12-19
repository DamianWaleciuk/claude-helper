import type { EngineInterface } from 'claude-code'

import type { Account } from '../domain/account'
import { parsePlan, parseUsageReport } from './usage-report'

// Plugins are given no limit of a single model (Fable) and no plan, but Claude Code
// prints both. `/usage` runs no model, so it costs nothing, and the login stays with
// Claude Code. `--safe-mode` loads no plugins: this one would start another child.
const USAGE = ['-p', '/usage', '--safe-mode', '--no-session-persistence']
const PLAN = ['auth', 'status']
const INIT = { stdin: '', timeoutMs: 30_000, env: { SESSION_HELPER_CHILD: '1' } }

export async function askClaude($: EngineInterface, now: number): Promise<Account | null> {
  // Were plugins loaded in the child after all, it ends here.
  if (await $.env.get('SESSION_HELPER_CHILD')) return null
  const claude = (await $.env.get('CLAUDE_CODE_EXECPATH')) || 'claude'
  const usage = await $.process.run([claude, ...USAGE], INIT)
  const report = parseUsageReport(usage.stdout, now)
  if (report === null) return null
  const status = await $.process.run([claude, ...PLAN], INIT).catch(() => null)
  return { takenAt: now, plan: status && parsePlan(status.stdout), ...report }
}
