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

/**
 * The version a release commit carries, given as `RELEASE=1.0.0 git commit`, so that the
 * commit the tag `v1.0.0` goes on holds `1.0.0` itself. Undefined where none is given;
 * an error where it is not `N.N.N`, as the commit must not go on with a wrong one.
 */
export function releaseVersion(release: string | undefined): string | undefined {
  if (release === undefined || release.trim() === '') return undefined
  const version = release.trim().replace(/^v/, '')
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`RELEASE is not a version N.N.N: ${release}`)
  return version
}
