# session-helper

A Claude Code plugin (repository: claude-helper). Each thing it does is a feature of its own: `usage` (the bars: context, agents, limits), `stats` (tokens by day and month, pace of the limits), `output` (leaves passed tests and progress out of what Claude reads), `settings` and `navigation` (where the limits stand in VS Code, `/limits`).
Talk to the owner in Polish; code, comments, commits and the README are in English. What the plugin shows is in seven languages, English by default.

## Commands

- `npm install`: once after cloning; it also turns the git hook on.
- `npm run check`: types, `claude plugin validate`, `claude plugin test`. Run it before every commit to `main`. It needs `.claude-plugin/types/`, which Claude Code writes the first time it loads the plugin.
- `claude --plugin-dir .`: try it live.
- `npm run media [-- <scene> [--at <ms>]]`: makes the pictures of the README from the plugin's own code (`scripts/media/`). Run it after a change to how anything looks.
- `npm run savings`: measures what `output` saves on the public logs of known projects (some 15 minutes, needs `gh`). Put its table in the README after a change to `output`, with the projects that gain nothing too. Make new rules only from `npm run savings -- learn`, which reads other projects: rules made from the measured ones would prove nothing.

## Architecture: feature first, clean inside

```
hooks/register.ts        entry: registers the features and starts them
types/index.d.ts         every value kept in $.state
src/shared/              theme (colours), i18n, settings, time, the panes
src/features/<feature>/
  domain/                types and rules; nothing from 'claude-code'
  application/           use cases, and the ports they need
  infrastructure/        the ports on the API of Claude Code ($), state, mappers
  presentation/          what is drawn
  index.ts               wires the feature to events
tests/<feature>/
```

- `domain` imports no other layer, `application` only `domain`. `infrastructure` and `presentation` may import both, and `presentation` reads state through `infrastructure/state.ts`.
- A feature may use another only through its `api.ts`, and one way: `stats` and `settings` use `usage`, `settings` uses `navigation`, and `output` uses `stats`. What two need and neither owns is in `src/shared/`.
- Colours are only in `src/shared/theme/colors.ts`, numbers of a feature in its `constants.ts`, words only in `src/shared/i18n/words/` (a new word goes in all seven files).
- Leave out a layer a small feature has no use for.
- New feature: its folder, `registerX(on)` in its `index.ts`, a call in `hooks/register.ts` (and `startX($)` if it has work at the start), tests, a section in the README. Its keys in `types/index.d.ts` start with its name (`usageLimits`).

What the engine refuses otherwise:

- `types/index.d.ts` has no imports, so the state types are declared there and `domain/` re-exports them.
- A function that takes `$` and lives in another file is a `function` declaration, not a `const` arrow.
- An `atom(...)` is in the same file as its `read` and `update`.
- `session.start`, as any event without a matcher, is hooked once in the whole plugin: in `hooks/register.ts`.
- The plugin's name cannot start with `claude-`.

In the apps a bar is one `Svg` (`barPicture`), so that nothing comes between what is used and the rest; in the terminal it is whole cells (`barRuns`). VS Code draws no `position: "absolute"`, no `mono` and one size of text, and its theme's `warning` can be the colour of its text. The percentage is in the very middle and the bars follow the width of the window (`layout.ts`). The bars have colours of their own, checked for contrast in `tests/shared/`.

Plugins get no limit of a single model (Fable) and no plan from the API. `ask-claude.ts` runs Claude Code itself every 5 minutes, once for all sessions: `claude -p /usage --safe-mode` (no model runs, so it is free) and `claude auth status` (only the plan is kept of it). Never drop `--safe-mode`: the child would load this plugin and start another. A model's limit is shown only where the account has one. The plugin never touches the login token.

`output` drops only lines it knows as noise (`domain/noise.ts`) from commands that only build, test or install (`domain/command.ts`); a line or a command it does not know stays whole. Never turn that round into a list of what to keep, and never cut the middle of an output: what is lost there makes Claude run the command again. A failed command is passed on whole, as the engine takes nothing but `deny` in its place, which reads as if it never ran (tried in 2.1.353). A new tool gets a line in `TOOLS` of `tests/output/`.

The settings of Claude Code are changed only on a press, through `$.config.set` and `/autocompact` (`settings/infrastructure/claude.ts`). Try such changes with `CLAUDE_CONFIG_DIR` set to an empty folder, never on the owner's own settings.

Where it draws: `StatusLine` (under the prompt) exists only in the terminal. The desktop app gets a `Pane` of the plugin's own. VS Code seats every pane above the band over the prompt, where Sidelings is, so to stand below it the limits are a row of that band (`AbovePrompt`), ordered by an `AbovePromptList` hook and the setting `rowsBelow`. They are never a pane there: that has a cross that takes them away for good, and goes to the side of a wide window. A `ui.render` hook may write no state: note it and write on a tick (`navigation/infrastructure/band.ts`).

## Versions and commits

One commit on `main` is one version. Always squash first.

- The version in `plugin.json` comes from git: the latest `vX.Y.Z` tag plus one patch per commit since. The pre-commit hook writes it; never edit it by hand.
- Work on a branch (`feat/<name>`, `fix/<name>`) with as many commits as you like. Then, with `npm run check` passing, land it as one commit:
  ```
  git switch main
  git merge --squash feat/<name>
  git commit -m "feat: <what it does>"
  ```
- Already on `main` with several commits not pushed: `git reset --soft origin/main`, then one `git commit`. Never squash what is pushed.
- Do not use `git commit --amend` (the hook would count the commit twice) or the squash button on GitHub (no hook runs there).
- New feature for people to notice: after its commit, `git tag vX.Y.0`. The next commit carries `X.Y.1`. Fixes need no tag.
- Commits follow Conventional Commits with a subject of at most 50 characters, and carry no AI attribution or session links.
- Commit, tag and push only when the owner asks. Push the tag too: `git push origin main vX.Y.0`.
