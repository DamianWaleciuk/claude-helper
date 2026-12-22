# session-helper

A Claude Code plugin (repository: claude-helper). Each thing it does is a feature of its own: `usage` (the bars: context, agents, limits), `stats` (tokens by day and month, who spent them, pace of the limits, the busy days and hours), `output` (leaves passed tests and progress out of what Claude reads), `compaction` (what a summary keeps), `dashes` (Claude writes the plain `-` alone), `alerts` (limits, an expired cache, Claude waiting or done, a call auto mode did not judge), `context` (what fills the context, with advice), `handoff` (the note across a break), `settings` and `navigation` (where the limits stand in the apps, `/helper`).
Talk to the owner in Polish; code, comments, commits and the README are in English. What the plugin shows is in seven languages, English by default.

## Commands

- `npm install`: once after cloning; it also turns the git hook on.
- `npm run check`: types, `claude plugin validate`, `claude plugin test`. Run it before every commit to `main`. It needs `.claude-plugin/types/`, which Claude Code writes the first time it loads the plugin.
- `claude --plugin-dir .`: try it live.
- `npm run media [-- <scene> [--at <ms>]]`: makes the pictures of the README from the plugin's own code (`scripts/media/`). Run it after a change to how anything looks.
- `npm run measure`: counts, on this machine, what the figures of `alerts`, `context`, the advice of `stats` and the recommended compaction window (`RECOMMENDED_WINDOW` of `settings`) rest on (conversations in `~/.claude/projects` and the plugin's store). It prints counts only and sends nothing. Run it again to change one of those figures, and put the result in the README.
- `npm run savings`: measures what `output` saves on the public logs of known projects (some 15 minutes, needs `gh`). Put its table in the README after a change to `output`, with the projects that gain nothing too. Make new rules only from `npm run savings -- learn`, which reads other projects: rules made from the measured ones would prove nothing.

## Architecture: feature first, clean inside

```
hooks/register.ts        entry: registers the features and starts them
types/index.d.ts         every value kept in $.state
src/shared/              theme (colours), i18n, settings, time, the panes, the band, the store
src/features/<feature>/
  domain/                types and rules; nothing from 'claude-code'
  application/           use cases, and the ports they need
  infrastructure/        the ports on the API of Claude Code ($), state, mappers
  presentation/          what is drawn
  index.ts               wires the feature to events
tests/<feature>/
```

- `domain` imports no other layer, `application` only `domain`. `infrastructure` and `presentation` may import both, and `presentation` reads state through `infrastructure/`, never from `$` itself.
- A feature may use another only through its `api.ts`, and one way: `stats` and `settings` use `usage`, `output` uses `stats`, `context` uses `usage`, `navigation` uses `context` and `handoff`, and `alerts` uses `usage` and `stats`. What two need and neither owns is in `src/shared/` (`stats` and `handoff` share `project.ts` and the loop of `store.ts`; `usage`, `settings` and `navigation` share `band.ts`; `plugin.ts` is the plugin's name). A type of another feature comes through its `api.ts` as well, with `import type`, into `domain` too.
- Colours are only in `src/shared/theme/colors.ts`, numbers of a feature in its `constants.ts`, words only in `src/shared/i18n/words/` (a new word goes in all seven files).
- The settings are in sentence case in every language: a tab, a title and a button begin with a capital, `labelOf` makes it so (`tests/settings/case.test.ts`). Only Claude Code's own names (`isOwnName`) stay as it writes them.
- Leave out a layer a small feature has no use for.
- New feature: its folder, `registerX(on)` in its `index.ts`, a call in `hooks/register.ts` (and `startX($)` if it has work at the start), tests, a section in the README. Its keys in `types/index.d.ts` start with its name (`usageLimits`).

What the engine refuses otherwise:

- `types/index.d.ts` has no imports, so the state types are declared there and `domain/` re-exports them.
- A function that takes `$` and lives in another file is a `function` declaration, not a `const` arrow.
- An `atom(...)` is in the same file as its `read` and `update`.
- `session.start` and `turn.complete`, as any event without a matcher, are hooked once in the whole plugin: in `hooks/register.ts`, where each feature's part of a turn is called.
- The plugin's name cannot start with `claude-`.

In the apps a bar is one `Svg` (`barPicture`), so that nothing comes between what is used and the rest; in the terminal it is whole cells (`barRuns`). VS Code draws no `position: "absolute"`, no `mono` and one size of text, and its theme's `warning` can be the colour of its text. The percentage is in the very middle and the bars follow the width of the window (`layout.ts`). The bars have colours of their own, checked for contrast in `tests/shared/`.

Plugins get no limit of a single model (Fable) and no plan from the API. `ask-claude.ts` runs Claude Code itself every 5 minutes, once for all sessions: `claude -p /usage --safe-mode` (no model runs, so it is free) and `claude auth status` (only the plan is kept of it). Never drop `--safe-mode`: the child would load this plugin and start another. A model's limit is shown only where the account has one. The plugin never touches the login token.

`output` drops only lines it knows as noise (`domain/noise.ts`) from commands that only build, test or install (`domain/command.ts`); a line or a command it does not know stays whole. Never turn that round into a list of what to keep, and never cut the middle of an output: what is lost there makes Claude run the command again. A failed command is passed on whole, as the engine takes nothing but `deny` in its place, which reads as if it never ran (tried in 2.1.353). A new tool gets a line in `TOOLS` of `tests/output/`.

Who spent what goes by `cost` of `$.agent.list()`, a part of the session's; the engine forgets agents that ended, so `statsSpending` keeps them. Nothing tells the share of a limit by agent, so never call it that. An expired cache is seen in `turn.step` (`stats/domain/spending.ts`).

The busy times go by cost, never call them time worked. The hours are in `hours-1` of `$.store`, the cost of each hour of the last 56 days, written as a turn ends; the days of the week come from the days of `tokens-1`. The calendar of a month is drawn from the days kept apart (`KEPT_DAYS`), in shades between those two colours (`shadesOf`). The card opens on the 8 weeks together (`statsWeek` null) and steps through each alone, as the month does. Both charts are one drawing (`stats/presentation/rhythm.ts`): a track in the ground of the rest of a bar, filled in the colour of what is used.

`compaction` only adds instructions, and none where the person gave their own; its hook has a `.catch`, as a full conversation must be compacted whatever fails. Measure a change to its words, on a conversation made anew, compacted twice, several times with and without: the first wording, "word for word" alone, lost every reason in 2 of 4 tries and was worse than nothing.

`dashes` puts every dash but `-` right: a rule in the system prompt (`prompt.compose`), the answer as it streams (`plainStream`, at `turn.step` in `hooks/register.ts`, which is hooked once there as `turn.complete` is), and what `Write`, `Edit`, `NotebookEdit` and the commands that commit or open a pull request write (`tool.call`). Never the `old_string` of an edit, which must be found in the file, nor another command, as a search for a dash needs it. The plugin draws no long dash of its own either: `-` stands for nothing in its tables and between hours and dates.

`alerts` tells of a call auto mode did not judge (a `tool.judge` observer: the verdict `ask` with no plugin behind it; once until Claude Code judges again, only for the main conversation) and never approves or refuses one: the hook gives back the verdict it was given. The state of Claude (waits, done) is told only where an app is, as the terminal has the person's eyes already.

The note of `handoff` is kept in `$.store` per project and never in the repository. Its wording (`HANDOFF_PROMPT`) is changed only by measurement, as the words of `compaction` are.

A reset is told by one window, which claims it in the store; a session with nothing to draw on (`claude -p`) claims none.

The settings draw the bars on top and one group at a time under them (`settingsSection`): VS Code shows some 14 lines of a pane, scrolls it as a whole and pins nothing, so all in one list put the bars out of sight. Their buttons have frames, as VS Code underlines a `plain` one, and its button is always as high as its label; so the tabs are headings of Markdown there, with links. Look at a new idea in a page with the extension's own `webview/newLook.css` first: the pictures of `npm run media` only resemble it.

The settings of Claude Code are changed only on a press, through `$.config.set` and `/autocompact` (`settings/infrastructure/claude.ts`). Try such changes with `CLAUDE_CONFIG_DIR` set to an empty folder, never on the owner's own settings. Unset `CLAUDE_CODE_PLUGIN_DIRS` there: the owner's plugins load by it, and Claude Code writes their `.claude-plugin/types/` anew with the tools of that empty folder.

Where it draws: `StatusLine` (under the prompt) exists only in the terminal. In VS Code and the desktop app the limits are a row of the band over the prompt (`AbovePrompt`), ordered by an `AbovePromptList` hook and the setting `rowsBelow`. They are never a pane there: that has a cross that takes them away for good, and goes to the side of a wide window, where on the desktop it also takes the room beside the prompt in which Sidelings stands. At `session.start` no app has joined yet (`$.session.surfaces()` is empty), and a pane opened then writes an error in the conversation. A `ui.render` hook may write no state: note it and write on a tick (`src/shared/band.ts`).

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
- New feature for people to notice: commit it as `RELEASE=X.Y.0 git commit`, so that the commit carries `X.Y.0` itself, then `git tag vX.Y.0` on it. The next commit carries `X.Y.1`. Fixes need no tag. Write the version in `CHANGELOG.md` in the same commit.
- The VS Code extension that installs the plugin is a repository of its own, `session-helper-vscode` beside this one; its page is built from this README (`npm run build` there). Keep the headings it looks for: `## 📦 Install`, `### From VS Code`, `## 📊 What you see`, `## 🔧 Development`, `## 📄 License` and the line of anchors.
- Commits follow Conventional Commits with a subject of at most 50 characters, and carry no AI attribution or session links.
- Commit, tag and push only when the owner asks. Push the tag too: `git push origin main vX.Y.0`.
