/**
 * `v0.2.0-3-gabc1234` (from `git describe --long`) to `0.2.3`: the tag's version with
 * one patch for each commit since, and for each commit being made now.
 * Undefined where the tag is not `vN.N.N`.
 */
export function versionFromDescribe(describe: string, pendingCommits = 0): string | undefined {
  const match = /^v(\d+)\.(\d+)\.(\d+)-(\d+)-g[0-9a-f]+$/.exec(describe.trim())
  if (!match) return undefined
  const [, major, minor, patch, commits] = match
  return `${major}.${minor}.${Number(patch) + Number(commits) + pendingCommits}`
}
