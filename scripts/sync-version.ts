/**
 * Writes the version into plugin.json: npm run version:sync [-- --next].
 * The version git tags give, `--next` counting the commit being made; or, for a
 * release, the one in RELEASE (`RELEASE=1.0.0 git commit`, then `git tag v1.0.0`).
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { releaseVersion, versionFromDescribe } from './version'

const ROOT = join(import.meta.dirname, '..')
const MANIFEST = join(ROOT, '.claude-plugin', 'plugin.json')

function describe(): string | undefined {
  try {
    return execFileSync('git', ['describe', '--tags', '--long', '--match', 'v*'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return undefined
  }
}

const version =
  releaseVersion(process.env.RELEASE) ??
  versionFromDescribe(describe() ?? '', process.argv.includes('--next') ? 1 : 0)
if (version === undefined) {
  console.log('version: no vX.Y.Z tag to count from, plugin.json left as it is')
} else {
  const manifest = readFileSync(MANIFEST, 'utf8')
  const updated = manifest.replace(/("version":\s*")[^"]*"/, `$1${version}"`)
  if (updated !== manifest) writeFileSync(MANIFEST, updated)
  console.log(`version: ${version}`)
}
