import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import { isRunner } from '../../src/features/output/domain/command'
import { withoutNoise } from '../../src/features/output/domain/noise'

const many = (line: (n: number) => string) => Array.from({ length: 20 }, (_, n) => line(n + 1)).join('\n')

test('only commands that build, test or install are trimmed, in any language', () => {
  for (const command of [
    'npm test', 'cd app && npm run test:unit -- --watch=false', 'npx vitest run 2>&1 | tail -50', 'pnpm exec jest', 'CI=1 yarn build', 'bun test',
    'pytest -v', 'python -m pytest tests', 'poetry run pytest', 'pip install -r requirements.txt', 'cargo test --all', 'go test ./... -v',
    './gradlew test', 'mvn -q verify', 'dotnet test', 'flutter test', 'fvm flutter test', 'bundle exec rspec', './vendor/bin/phpunit', 'mix test',
    'docker build -t app .', 'make check', 'cd app; $env:CI = 1; npm test', 'swift test',
    'npx tsc --noEmit', 'pnpm -r test', 'npx turbo run build', 'pixi run test', 'pixi run -e dev pytest -v', 'pixi install', 'make', 'make -j 8', 'make -j$(nproc) all',
    './configure && make && make check', 'cmake -B build && cmake --build build -j4', 'ctest --output-on-failure', 'bazel test //...', 'sudo apt-get install -y cmake',
    'dotnet build -c Release 2>&1 | tail -5', 'sbt test', 'cargo nextest run', 'xvfb-run --auto-servernum npm run test:unit -- --maxWorkers=50%', 'xvfb-run -a npm test',
  ]) expect([command, isRunner(command)]).toEqual([command, true])
  for (const command of [
    'cat test.log', 'git diff', 'git log --oneline', 'cat CHECKLIST.md; npm test', 'npm test && cat report.txt', 'grep -r "npm test" .', 'echo "cargo test"',
    'npm run report', 'cargo run', 'python build.py', "python - <<'E'\nflutter test\nE", 'ls', 'npm test # full', '', 'pixi run serve', 'make print-version', 'make help', 'npm test; ./configure.log',
  ]) expect([command, isRunner(command)]).toEqual([command, false])
})

/** What each tool prints: a line that goes, and what must stay. */
const TOOLS: readonly [name: string, noise: (n: number) => string, rest: string][] = [
  ['Jest', n => `    ✓ adds ${n} (2 ms)`, '  ● Cart › adds\n    Expected: 1\nTests:       1 failed, 20 passed, 21 total'],
  ['Vitest in colours', n => ` \x1b[32m✓\x1b[39m src/cart${n}.test.ts (3 tests) 4ms`, ' Test Files  20 passed (20)'],
  ['pytest -v', n => `tests/test_cart.py::test_add[${n}] PASSED                 [ ${n}%]`, 'tests/test_cart.py::test_error FAILED [ 99%]\n=== 1 failed, 20 passed in 0.1s ==='],
  ['pytest', n => `tests/test_cart${n}.py ....s.        [ ${n}%]`, 'tests/test_b.py ..F.    [100%]\n1 failed'],
  ['unittest', n => `test_add${n} (tests.Cart) ... ok`, 'test_b (tests.Cart) ... FAIL\nRan 21 tests in 0.1s'],
  ['Cargo', n => `test cart::adds_${n} ... ok`, 'test cart::fails ... FAILED\ntest result: FAILED. 20 passed; 1 failed'],
  ['Cargo build', n => `   Compiling serde_${n} v1.0.${n}`, 'warning: unused variable: `x`\n    Finished dev profile'],
  ['Go', n => `--- PASS: TestAdd${n} (0.00s)`, '--- FAIL: TestSum (0.00s)\n    cart_test.go:12: got 1\nok  \texample.com/cart\t0.01s'],
  ['Gradle', n => `CartTest > adds ${n} PASSED`, 'CartTest > fails FAILED\nBUILD FAILED in 2s'],
  ['Gradle tasks', n => `> Task :lib${n}:compileJava UP-TO-DATE`, '> Task :app:compileJava FAILED\nBUILD SUCCESSFUL in 1s'],
  ['Maven', n => `[INFO] Downloading from central: https://repo/a${n}.jar`, '[ERROR] COMPILATION ERROR\n[INFO] Tests run: 20, Failures: 0'],
  ['.NET', n => `  Passed Cart.Adds${n} [2 ms]`, '  Failed Cart.Sums [1 ms]\nPassed!  - Failed: 0, Passed: 20'],
  ['Flutter', n => `00:0${n % 9} +${n}: adds ${n}`, '00:04 +20 -1: sums [E]\n  Expected: 1\n00:05 +20 -1: Some tests failed.'],
  ['XCTest', n => `Test Case '-[Cart testAdd${n}]' passed (0.001 seconds).`, "Test Case '-[Cart testSum]' failed (0.002 seconds).\nExecuted 21 tests"],
  ['Bun', n => `(pass) adds ${n} [0.10ms]`, '(fail) sums\n 20 pass\n 1 fail'],
  ['TAP', n => `ok ${n} - adds`, 'not ok 21 - sums\n# fail 1'],
  ['pip', n => `Requirement already satisfied: lib${n} in /usr/lib`, 'ERROR: No matching distribution found for nothing\nSuccessfully installed a-1.0'],
  ['GoogleTest', n => `[       OK ] Cart.Adds${n} (0 ms)`, '[  FAILED  ] Cart.Sums (0 ms)\ncart_test.cc:12: Failure\n[  PASSED  ] 20 tests.'],
  ['CTest', n => ` ${n}/21 Test #${n}: cart_${n} ...............   Passed    0.01 sec`, '21/21 Test #21: sums ...............***Failed    0.01 sec\n95% tests passed, 1 tests failed out of 21'],
  ['Make', n => `gcc -Wall -Werror -O2 -c -o cart${n}.o cart${n}.c`, "cart.c:3:5: error: expected ';'\nmake: *** [Makefile:4: cart.o] Error 1"],
  ['Make in short', n => `    CC cart${n}.o`, 'cart.c:9:1: warning: unused variable'],
  ['configure', n => `checking for header${n}.h... yes`, 'configure: error: no acceptable C compiler found in $PATH'],
  ['Ninja', n => `[${n}/21] CXX cart${n}.o`, 'FAILED: cart.o\nninja: build stopped: subcommand failed.'],
  ['C#, dotnet build', n => `  Cart.Part${n} -> /src/bin/Cart.Part${n}.dll`, "Cart.cs(3,5): error CS1002: ; expected [/src/Cart.csproj]\n    1 Error(s)"],
  ['C#, restore', n => `  Restored /src/Cart${n}/Cart${n}.csproj (in 6 ms).`, 'Cart.cs(9,1): warning CS0168: unused\nBuild succeeded.'],
  ['TypeScript in many packages', n => `packages/cart test:  ✓ src/cart${n}.test.ts (3 tests) 4ms`, 'src/cart.ts(3,5): error TS2322: Type\npackages/cart test: Tests  1 failed | 20 passed'],
  ['Nextest', n => `        PASS [   0.05${n % 9}s] (${n}/21) cart adds_${n}`, '        FAIL [   0.041s] (21/21) cart sums\n     Summary 21 tests run: 20 passed, 1 failed'],
  ['ScalaTest', n => `[info] - adds ${n}`, '[info] - sums *** FAILED ***\n[info] Tests: succeeded 20, failed 1'],
  ['Xcode', n => `SwiftCompile normal arm64 /src/Cart${n}.swift (in target 'Cart')`, "/src/Cart.swift:3:5: error: cannot find 'x' in scope\n** BUILD FAILED **"],
  ['apt', n => `Get:${n} http://archive.ubuntu.com/ubuntu noble/main amd64 lib${n}`, 'E: Unable to locate package nothing'],
  ['apt, reading its database', n => `(Reading database ... ${n}%`, 'E: Unable to locate package nothing'],
  ['sbt', n => `[info] compiling ${n} Scala sources to /src/target/scala-3.3.9/classes ...`, '[error] /src/Cart.scala:3:5: not found: value x\n[error] (Compile / compileIncremental) Compilation failed'],
  ['scalafmt', n => `[info] scalafmt: Checking ${n} Scala sources (/src/cart${n})...`, '[warn] /src/Cart.scala isn\'t formatted properly!'],
  ['Bazel', n => `(22:42:0${n % 9}) [${n} / 263] Compiling src/cart${n}.cc; 0s remote-cache ... (14 actions, 0 running)`, 'ERROR: /src/BUILD:3:8: Compiling src/cart.cc failed: (Exit 1)\nFAILED: Build did NOT complete successfully'],
  ['Prettier', n => `\x1b[90msrc/cart${n}.ts\x1b[39m ${n}ms (unchanged)`, 'src/sum.ts 12ms\n[warn] src/bad.ts'],
  ['Docker', n => `#8 sha256:ab${n} 1.2MB / 3MB 0.2s`, '#9 [4/5] RUN npm ci\n#9 ERROR: process did not complete'],
]

test('passed tests and progress go, and every other line stays as it was', () => {
  for (const [name, noise, rest] of TOOLS) {
    const trimmed = withoutNoise(`${many(noise)}\n${rest}`)
    expect([name, trimmed.slice(0, trimmed.lastIndexOf('\n'))]).toEqual([name, rest])
    expect(trimmed).toContain('20 lines')
  }
})

test('what is short, or in no known form, is the very same', () => {
  const other = many(n => `строка ${n}: Erreur à la ligne ${n}`)
  for (const text of ['', '✓ one\n✓ two\n2 passed', other]) expect(withoutNoise(text)).toBe(text)
  // Trouble on the way is no progress.
  expect(withoutNoise(many(n => `Downloading lib${n} failed, trying again`))).not.toContain('session-helper')
})

const run = (on: On, saved: Record<string, unknown>, answer: object) => {
  const clock = mock.clock(on)
  mock.store(on, { settings: saved })
  on('tool.call', () => answer as never)
  return clock
}
const OUTPUT = `${many(n => `✓ adds ${n}`)}\n20 passed`
const stdoutOf = (ran: unknown) => (ran as { result: { stdout: string } }).result.stdout

test('Claude gets it trimmed from both shells, and whole where asked', async ($, on) => {
  run(on, {}, { result: { stdout: OUTPUT, stderr: '', interrupted: false } })
  for (const tool of ['Bash', 'PowerShell'] as const) {
    expect(stdoutOf(await $.tool.call({ tool, command: 'npm test' }))).toMatch(/^20 passed\n\[session-helper: 20 lines/)
    expect(stdoutOf(await $.tool.call({ tool, command: 'npm test # full' }))).toBe(OUTPUT)
    expect(stdoutOf(await $.tool.call({ tool, command: 'cat notes.txt' }))).toBe(OUTPUT)
  }
})

test('an output kept in a file is left alone', async ($, on) => {
  run(on, {}, { result: { stdout: OUTPUT, stderr: '', interrupted: false, persistedOutputPath: '/tmp/x' } })
  expect(stdoutOf(await $.tool.call({ tool: 'Bash', command: 'npm test' }))).toBe(OUTPUT)
})

test('a command that failed is passed on whole, and so is all where it is off', async ($, on) => {
  let isFailing = true
  mock.clock(on)
  mock.store(on)
  on('tool.call', () => (isFailing ? { isError: true, result: OUTPUT, text: OUTPUT } : { result: { stdout: OUTPUT, stderr: '', interrupted: false } }) as never)
  on('state.get', (_, e, next) => (e.key === 'settings' ? ({ value: { value: { isTrimming: false }, version: 1 } } as never) : next(e)))
  expect((await $.tool.call({ tool: 'Bash', command: 'npm test' })).text).toBe(OUTPUT)
  isFailing = false
  expect(stdoutOf(await $.tool.call({ tool: 'Bash', command: 'npm test' }))).toBe(OUTPUT)
})
