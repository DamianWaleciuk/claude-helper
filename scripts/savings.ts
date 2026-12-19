/**
 * Measures what `output` saves other people: npm run savings. It reads the public logs of well-known projects on GitHub, what
 * their tests, builds and installations printed the last time they passed, and compares what Claude would read of them with
 * and without the plugin. Nothing of theirs runs here. Needs `gh`, logged in. Prints a row for every command.
 *
 * `npm run savings -- learn` reads other projects instead, those to learn new lines from: a rule made from the projects that
 * are measured would prove nothing. What was read is kept in `.preview/savings/`; delete it for the latest.
 */
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'

import { isRunner } from '../src/features/output/domain/command'
import { withoutNoise } from '../src/features/output/domain/noise'

type Projects = Readonly<Record<string, readonly string[]>>
/** Chosen for being known, before anything was measured. None is taken out for what it shows. */
const MEASURED: Projects = {
  JavaScript: ['expressjs/express', 'tj/commander.js', 'vuejs/core', 'axios/axios', 'fastify/fastify'],
  TypeScript: ['trpc/trpc', 'colinhacks/zod', 'nestjs/nest', 'typeorm/typeorm', 'mrdoob/three.js'],
  Python: ['pallets/click', 'pallets/flask', 'fastapi/fastapi', 'psf/requests', 'python-poetry/poetry'],
  Rust: ['BurntSushi/ripgrep', 'tokio-rs/tokio', 'serde-rs/serde', 'clap-rs/clap'],
  Go: ['gin-gonic/gin', 'spf13/cobra', 'gohugoio/hugo', 'go-chi/chi'],
  Java: ['google/gson', 'junit-team/junit-framework', 'mockito/mockito', 'spring-projects/spring-petclinic'],
  Kotlin: ['detekt/detekt', 'InsertKoinIO/koin', 'ktorio/ktor'],
  'C#': ['App-vNext/Polly', 'Humanizr/Humanizer', 'DapperLib/Dapper', 'FluentValidation/FluentValidation', 'xunit/xunit'],
  'C and C++': ['catchorg/Catch2', 'gabime/spdlog', 'simdjson/simdjson', 'libuv/libuv', 'jqlang/jq'],
  'Dart and Flutter': ['felangel/bloc', 'dart-lang/http', 'cfug/dio'],
  PHP: ['laravel/framework', 'composer/composer', 'guzzle/guzzle'],
  Ruby: ['jekyll/jekyll', 'sinatra/sinatra', 'rubocop/rubocop'],
  Elixir: ['phoenixframework/phoenix', 'elixir-ecto/ecto'],
  Swift: ['Alamofire/Alamofire', 'vapor/vapor'],
  Scala: ['typelevel/cats', 'scalatest/scalatest'],
  'With Pixi': ['rerun-io/rerun', 'prefix-dev/rattler-build', 'scipy/scipy'],
}
const LEARNED: Projects = {
  TypeScript: ['pixijs/pixijs', 'vitejs/vite', 'microsoft/TypeScript', 'date-fns/date-fns'],
  Kotlin: ['square/okhttp', 'Kotlin/kotlinx.coroutines'],
  'C#': ['serilog/serilog', 'jellyfin/jellyfin', 'moq/moq', 'AutoMapper/AutoMapper'],
  'C and C++': ['fmtlib/fmt', 'google/googletest', 'nlohmann/json', 'redis/redis', 'DaveGamble/cJSON'],
  Go: ['stretchr/testify', 'labstack/echo'],
  'Dart and Flutter': ['rrousselGit/riverpod', 'flutter/packages'],
  Ruby: ['rspec/rspec', 'faker-ruby/faker'],
  Swift: ['apple/swift-argument-parser', 'pointfreeco/swift-composable-architecture'],
  Scala: ['scala/scala3', 'zio/zio'],
  'With Pixi': ['prefix-dev/pixi', 'conda/rattler', 'mamba-org/mamba'],
}
const PROJECTS = process.argv[2] === 'learn' ? LEARNED : MEASURED
const KEPT = join(import.meta.dirname, '..', '.preview', 'savings')

/** Above this Claude Code keeps an output in a file and Claude reads its first 2 KB; the plugin leaves that alone. */
const LONGEST = 30_000
const PREVIEW = 2_200
/** About as many characters make a token. */
const CHARS = 4
const RUNS = 60
const JOBS = 6
const AT_ONCE = 8
const MOST = 200 * 1024 * 1024

const run = promisify(execFile)
/** What GitHub answers, from the last time where that is kept. */
const gh = async (path: string): Promise<string> => {
  const file = join(KEPT, path.replace(/[^\w.-]+/g, '_'))
  if (existsSync(file)) return readFileSync(file, 'utf8')
  const { stdout } = await run('gh', ['api', path], { encoding: 'utf8', maxBuffer: MOST })
  writeFileSync(file, stdout)
  return stdout
}

/** The commands of a log, each with what it printed. */
function* stepsOf(log: string): Generator<{ command: string; output: string }> {
  const lines = log.split(/\r?\n/).map(line => line.replace(/^\uFEFF?\d{4}-\d\d-\d\dT[\d:.]+Z ?/, ''))
  for (let i = 0; i < lines.length; i += 1) {
    if (!lines[i]?.startsWith('##[group]Run ')) continue
    const command: string[] = []
    for (; i < lines.length && lines[i] !== '##[endgroup]'; i += 1) {
      const typed = /^\x1b\[36;1m(.*)\x1b\[0m$/.exec(lines[i] ?? '')?.[1]
      if (typed !== undefined) command.push(typed)
    }
    const from = i + 1
    while (i + 1 < lines.length && !/^(##\[group\]Run |Post job cleanup\.|##\[error\])/.test(lines[i + 1] ?? '')) i += 1
    if (command.length > 0) yield { command: command.join('\n').trim(), output: lines.slice(from, i + 1).join('\n') }
  }
}

const tokens = (chars: number): number => Math.round(chars / CHARS)
const percent = (before: number, after: number): string => `${Math.round((1 - after / Math.max(1, before)) * 100)}%`

type Measured = { language: string; repo: string; command: string; before: number; after: number; isLong: boolean }

async function measure(language: string, repo: string): Promise<Measured[]> {
  const found = new Map<string, Measured>()
  const workflows = new Set<number>()
  const { workflow_runs: runs } = JSON.parse(await gh(`repos/${repo}/actions/runs?status=success&per_page=${RUNS}`)) as { workflow_runs: { id: number; workflow_id: number }[] }
  for (const { id, workflow_id: workflow } of runs) {
    if (workflows.has(workflow)) continue
    workflows.add(workflow)
    const { jobs } = JSON.parse(await gh(`repos/${repo}/actions/runs/${id}/jobs?per_page=${JOBS}`)) as { jobs: { id: number; conclusion: string }[] }
    for (const job of jobs.filter(({ conclusion }) => conclusion === 'success')) {
      // A log may be gone already.
      const log = await gh(`repos/${repo}/actions/jobs/${job.id}/logs`).catch(() => '')
      for (const { command, output } of stepsOf(log)) {
        if (found.has(command) || !isRunner(command)) continue
        const isLong = output.length > LONGEST
        const before = isLong ? PREVIEW : output.length
        found.set(command, { language, repo, command, before, after: isLong ? before : withoutNoise(output).length, isLong })
      }
    }
  }
  return [...found.values()]
}

mkdirSync(KEPT, { recursive: true })
const queue = Object.entries(PROJECTS).flatMap(([language, repos]) => repos.map(repo => ({ language, repo })))
const results = new Map<string, Measured[]>()
const order = queue.map(({ repo }) => repo)
const work = async () => {
  for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
    const { language, repo } = next
    const list = await measure(language, repo).catch((error: unknown) => {
      console.error(`${repo}: ${String(error).split('\n')[0]}`)
      return []
    })
    if (list.length === 0) console.error(`${repo}: no command found`)
    results.set(repo, list)
  }
}
await Promise.all(Array.from({ length: AT_ONCE }, work))
const all = order.flatMap(repo => results.get(repo) ?? [])

for (const { language, repo, command, before, after, isLong } of all)
  console.log([language, repo, command.replace(/\s+/g, ' ').slice(0, 60), tokens(before), tokens(after), percent(before, after), isLong ? 'in a file' : ''].join(' | '))

const sum = (list: typeof all, of: 'before' | 'after') => list.reduce((total, one) => total + one[of], 0)
console.log('\nLanguage | projects | commands | shortened | tokens before | after | saved')
for (const language of [...Object.keys(PROJECTS), 'All']) {
  const list = all.filter(one => language === 'All' || one.language === language)
  const [before, after] = [sum(list, 'before'), sum(list, 'after')]
  console.log([language, new Set(list.map(({ repo }) => repo)).size, list.length, list.filter(one => one.after < one.before).length, tokens(before), tokens(after), percent(before, after)].join(' | '))
}
