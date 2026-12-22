/** Whether a command only builds, tests or installs, so that what it prints is known. Anything else is read for its own sake. */

/** Says nothing itself, or only passes on the end of what another says. */
const SILENT = /^(cd|export|set|source|\.|mkdir|true|pushd|popd|\$env:\S+)(\s|$)/
const TASK = String.raw`[\w:.-]*(test|spec|e2e|build|compile|check|lint|verify|ci)[\w:.-]*`
const RUNNERS = [
  // JavaScript and TypeScript
  String.raw`(npm|pnpm|yarn|bun)\s+((-r|--recursive|--filter[= ]\S+|-F\s+\S+|-w\s+\S+)\s+)*(run\s+)?(${TASK}|i|install|add)\b`,
  String.raw`(jest|vitest|mocha|ava|tap|tsc|vue-tsc|eslint|vite\s+build|playwright\s+test|cypress\s+run|node\s+--test|deno\s+(test|check))\b`,
  String.raw`(turbo|nx|lerna)\s+(run-many\s+|run\s+|affected\s+)?(-t\s+|--target[= ])?${TASK}`,
  // Python, conda and Pixi
  String.raw`(pytest|py\.test|tox|nox|python3?\s+-m\s+(pytest|unittest)|pip3?\s+install|python3?\s+-m\s+pip\s+install|poetry\s+install|uv\s+(sync|pip\s+install))\b`,
  String.raw`pixi\s+(install|add|(run|r)\s+(-\S+\s+(\S+\s+)??)*${TASK})(\s|$)`,
  String.raw`(conda|mamba|micromamba)\s+(install|create|env\s+(create|update))\b`,
  // Rust, Go, Swift
  String.raw`(cargo\s+(\+\S+\s+)?(test|build|check|clippy|nextest|install)|go\s+(test|build|vet)|gotestsum|swift\s+(test|build)|xcodebuild)\b`,
  // C and C++
  String.raw`(ctest|ninja|cmake|meson\s+(test|compile|setup)|bazel(isk)?\s+(test|build))\b`,
  String.raw`(\.\.?/)+configure(\s|$)`,
  String.raw`(make|gmake|nmake|mingw32-make)(\s+(-\S+(\s+\d+)?|\w+=\S*))*(\s+(all|${TASK})(\s.*)?)?$`,
  String.raw`(just|task)\s+${TASK}(\s|$)`,
  // JVM and .NET
  String.raw`((\./|\.\\)?(gradlew|mvnw)(\.bat|\.cmd)?|gradle|mvn|sbt|dotnet\s+(test|build|restore|publish)|msbuild)\b`,
  // Dart, PHP, Ruby, Elixir
  String.raw`((flutter|dart)\s+(test|build|pub\s+get)|composer\s+(install|update)|phpunit|pest|php\s+artisan\s+test|rspec|rake\s+(test|spec)|bundle\s+install|mix\s+test)\b`,
  // Docker and the packages of a system
  String.raw`(docker\s+(build|pull|buildx\s+build)|docker[ -]compose\s+(build|pull))\b`,
  String.raw`(apt|apt-get|apk|dnf|yum|brew)\s+(-\S+\s+)*(install|update|upgrade|add)\b`,
]
const RUNNER = new RegExp(`^(${RUNNERS.join('|')})`)
/** What may stand before a program: variables, and those that run another. */
const BEFORE = /^(\w+=\S*\s+|pixi\s+(run|r)\s+((-e|--environment)\s+\S+\s+)*|(sudo|time|npx|pnpx|bunx|fvm|rtk|xvfb-run|(pnpm|yarn|npm|bundle|poetry)\s+exec|(poetry|uv|bun)\s+run|timeout\s+\S+)\s+(--?[\w-]+\s+)*|(\.\/)?(vendor|node_modules\/\.)\/?bin\/)/

/** A press of the person's own on the brake: the command ends with it. A comment in Bash and PowerShell alike. */
export const WHOLE = '# full'

/** Without what stands before it, a step at a time, as a task of Pixi is known only with it. */
const runs = (program: string): boolean => {
  if (RUNNER.test(program)) return true
  const shorter = program.replace(BEFORE, '')
  return shorter !== program && runs(shorter)
}

export const isRunner = (command: string): boolean => {
  // Text in quotes or of more lines, as of a script typed in, may hold anything.
  if (command.trimEnd().endsWith(WHOLE) || /<<|@['"]/.test(command)) return false
  const steps = command
    .replace(/'[^']*'|"[^"]*"/g, '_')
    .split(/&&|\|\||;|\r?\n/)
    .map(step => step.split('|')[0]?.replace(/\s*\d?>.*$/, '').trim() ?? '')
    .filter(step => step !== '' && !SILENT.test(step))

  return steps.length > 0 && steps.every(runs)
}
