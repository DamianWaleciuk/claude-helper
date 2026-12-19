import { isAccountDue } from '../domain/account'
import type { UsagePorts } from './ports'

/** Reads the account where it is time to, once for all sessions. Says whether there is something new. */
export const refreshAccount = async ({ now, account }: UsagePorts): Promise<boolean> => {
  const startedAt = await now()
  if (!isAccountDue(await account.load(), await account.askedAt(), startedAt)) return false
  // Before the answer, so that no other session asks meanwhile, nor at every tick where it fails.
  await account.setAskedAt(startedAt)
  const report = await account.ask(startedAt)
  if (report === null) return false
  await account.save(report)
  return true
}
