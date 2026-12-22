import { WHOLE } from './command'

/** A test that passed, told on a line of its own. The sums at the end are no such line. */
const PASSED = [
  // Jest, Vitest, Mocha, Playwright, node --test, PHPUnit and Pest, also with the name of a package before it
  /^(?:(?:\S+ )?\S+: )?\s*[✓✔√]\s/,
  /^\s*PASS\s+\S+[./\\]\S+/,
  // Bun, TAP
  /^\(pass\)\s/,
  /^\s*ok \d+\b(?!.*# TODO)/,
  // Cargo, Deno, unittest
  /\s\.\.\. ok( \(.*\))?$/,
  // pytest, also with many workers; Gradle
  /^\S+::.+\sPASSED(\s+\[\s*\d+%\])?$/,
  /^\[gw\d+\]\s+\[\s*\d+%\]\s+PASSED\s/,
  /^\S+\.py [.s]+\s+\[\s*\d+%\]$/,
  /^\S.* > .+ PASSED$/,
  // Go
  /^\s*--- PASS: /,
  /^=== (RUN|PAUSE|CONT|NAME)\s/,
  // GoogleTest, CTest, Meson, Bazel
  /^(\d+: )?\[( RUN      |       OK |-{10})\]/,
  /^\s*\d+\/\d+ Test\s+#\d+: .*\sPassed\s+[\d.]+ sec$/,
  /^\s+Start\s+\d+: \S/,
  /^\s*\d+\/\d+ .*\sOK\s+[\d.]+ ?s$/,
  /^\/\/\S+\s+(\(cached\) )?PASSED in /,
  // Nextest, ScalaTest, ScalaCheck, MUnit
  /^\s+PASS \[\s*[\d.]+s\]/,
  /^\[info\] - (?!.*(FAILED|IGNORED|CANCELED|pending))/,
  /^(\[info\] )?\s*\+ .*(OK, passed \d+ tests\.|\s[\d.]+m?s)\s*$/,
  // .NET, XCTest, Swift Testing
  /^◇ Test .* started\.$/,
  /^\s+Passed \S.*\[.*\d+ m?s\]$/,
  /^Test Case .* (started|passed)\b/,
  // Dart and Flutter
  /^\d{2}:\d{2} \+\d+(?: ~\d+)?(?: -\d+)?: (?!.*(\[E\]|All tests passed|Some tests failed|No tests ran))/,
]
/** How far something has come. */
const PROGRESS = [
  // Cargo
  /^\s+(Compiling|Checking|Downloading|Downloaded|Fresh|Locking|Adding) \S+ v\d/,
  // Maven, Gradle
  /^\[INFO\]( -+| --- .+ ---| (Deleting|Copying|Building jar:|Nothing to compile|skip non existing).*)?\s*$/,
  /^(\[INFO\] )?(Downloading|Downloaded)( from \S+)?: /,
  /^> Task :\S+( (UP-TO-DATE|NO-SOURCE|FROM-CACHE|SKIPPED))?$/,
  // pip
  /^\s*(Collecting|Downloading|Using cached|Requirement already satisfied:|Preparing metadata|Installing build dependencies|Getting requirements to build) ?\S/,
  // Composer, Bundler
  /^\s+- (Downloading|Installing) \S+ \(/,
  /^(Using|Fetching|Installing) \S+ \d+\.\d\S*$/,
  // Docker
  /^[0-9a-f]{12}: (Pulling fs layer|Waiting|Downloading|Verifying Checksum|Download complete|Extracting|Pull complete|Already exists)/,
  /^#\d+ (sha256:\S+|extracting|resolve|transferring)\b/,
  // MSBuild
  /^\s+[\w.-]+ -> \S.*\.(dll|exe)$/,
  /^\s+(Restored|Building Custom Rule) \S/,
  // Make and configure
  /^\s+(CC|CXX|LD|AR|LINK|CCLD|CXXLD|GEN|INSTALL) +\S+$/,
  /^checking .+\.\.\. \S/,
  /^-- (Performing Test|Looking for|Check for|Checking for|Detecting) /,
  // Debian and Ubuntu
  /^(Get|Hit|Ign):\d+ /,
  /^(Selecting previously unselected package|Preparing to unpack|Unpacking|Setting up|Processing triggers for) \S/,
  /^\(Reading database \.\.\. /,
  // CMake, Ninja, Swift, Yarn
  /^\[\s*\d+%\] (Building|Linking|Built target) /,
  /^\[\d+\/\d+\] \S/,
  // sbt, scalafmt, Bazel, Prettier
  /^\[info\] (compiling \d+ |done compiling$|scalafmt: (Checking|Formatting) \d+ )/,
  /^(\(\d\d:\d\d:\d\d\) )?\[[\d,]+ \/ [\d,]+\] \S/,
  /^\S+ \d+ms \(unchanged\)$/,
]
/** A command a build runs, told before it runs. Its flags may well name errors; what goes wrong has lines of its own. */
const ECHOED = [
  /^(\S*\/)?([\w-]+-)?(gcc|cc|g\+\+|c\+\+|clang|clang\+\+)(-[\d.]+)? .*\s-(c|o)\s/,
  // Xcode
  /^(SwiftCompile|SwiftEmitModule|SwiftDriver|CompileC|Ld|Libtool|ProcessInfoPlistFile|CopySwiftLibs|RegisterExecutionPolicyException|WriteAuxiliaryFile|MkDir) .+ /,
  /^    (cd \/|\/Applications\/Xcode\S*\.app\/|builtin-|export \w+\\?=)/,
]
const TROUBLE = /error|warn|fail/i
const COLOURS = /\x1b\[[0-9;]*m/g

/** Fewer lines than this are not worth a note about them. */
const LEAST = 10

const isNoise = (line: string): boolean =>
  [...PASSED, ...ECHOED].some(one => one.test(line)) || (!TROUBLE.test(line) && PROGRESS.some(one => one.test(line)))

/** What a tool printed without passed tests and progress, and a line that tells so; the very same text where there is little of them. */
export const withoutNoise = (text: string): string => {
  const lines = text.split('\n')
  const kept = lines.filter(line => !isNoise(line.replace(COLOURS, '').replace(/\r$/, '')))
  const left = lines.length - kept.length
  if (left < LEAST) return text

  // Where a block is gone, its empty lines are too.
  const rest = kept.filter((line, i) => line.trim() !== '' || (kept[i - 1] ?? '').trim() !== '')

  return `${rest.join('\n').trimEnd()}\n[session-helper: ${left} lines of passed tests and progress left out, nothing else. To see them, run the command again with "${WHOLE}" at its end.]`
}
