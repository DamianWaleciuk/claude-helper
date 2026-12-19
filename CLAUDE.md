# session-helper

A Claude Code plugin (repository: claude-helper). Each thing it does is a feature of its own; the first, `usage`, shows when the session and weekly limits reset and how full the context is.
Talk to the owner in Polish; code, comments and commits are in English, the README and what the plugin shows are in Polish.

## Commands

- `npm install`: once after cloning; it also turns the git hook on.
- `npm run check`: types, `claude plugin validate`, `claude plugin test`. Run it before every commit to `main`. It needs `.claude-plugin/types/`, which Claude Code writes the first time it loads the plugin.
- `claude --plugin-dir .`: try it live.

## Architecture: feature first, clean inside

```
hooks/register.ts        entry: one line per feature, nothing else
types/index.d.ts         every value kept in $.state
src/features/<feature>/
  domain/                types and rules; nothing from 'claude-code'
  application/           use cases, and the ports they need
  infrastructure/        the ports on the API of Claude Code ($), state, mappers
  presentation/          what is drawn
  index.ts               wires the feature to events
tests/<feature>/
```

- `domain` imports no other layer, `application` only `domain`. `infrastructure` and `presentation` may import both, and `presentation` reads state through `infrastructure/state.ts`.
- Features never import from each other. Make `src/shared/` only once two features need the same code.
- Leave out a layer a small feature has no use for.
- New feature: its folder, `registerX(on)` in its `index.ts`, a call in `hooks/register.ts`, tests, a section in the README. Its keys in `types/index.d.ts` start with its name (`usageLimits`).

What the engine refuses otherwise:

- `types/index.d.ts` has no imports, so the state types are declared there and `domain/` re-exports them.
- A function that takes `$` and lives in another file is a `function` declaration, not a `const` arrow.
- An `atom(...)` is in the same file as its `read` and `update`.
- The plugin's name cannot start with `claude-`.

Where it draws: `StatusLine` (under the prompt) exists only in the terminal. The desktop app and VS Code get `AbovePrompt`.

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
