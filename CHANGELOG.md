# Changelog

Each commit on `main` is a version: a tag `vX.Y.0` marks a feature to notice, and every commit after it counts one patch.

## 1.0.0

The first stable version, and the first in the Visual Studio Marketplace, through the Session Helper extension that adds the plugin to Claude Code.

- **Days by the calendar.** "Today", "7 days" and "30 days" no longer shift by a day around a change of the clocks.
- **A start that fails leaves the rest.** One feature that cannot start no longer takes `/helper` and the others with it, and a failed read of the settings no longer fails a tool call.
- **Plain dashes** also in `git -C <dir> commit` and `git -c key=value commit`.
- **Agents** have a short name of two letters with a capital, as the limits have.
- The settings link to this documentation, and use the same words for the same things in every group.

## 0.8.0

- **Plain dashes.** Claude writes the plain `-` alone: in answers as they stream, in the files it writes and in commits.

## 0.7.0

- **Busy days and hours.** Charts of the days of the week and the hours of the day by what they cost, week by week or 8 weeks together.
- **Calendar of the month.** Each day shaded by what it cost.

## 0.6.0

- Alerts when Claude waits for you or is done, in VS Code and the desktop app.
- `/helper context`: what fills the context, with advice on what to drop.
- `/helper handoff` and `/helper resume`: a note of the work for a new conversation.
- Advice of the week in the statistics.
- The command is `/helper`; `/limits` still works.

## 0.5.0

- Who used the tokens: the conversation and each agent, by estimated cost.
- The pace of each limit: whether it lasts until its reset.
- Alerts for a limit that runs low or resets, and for an expired cache.

## 0.4.0

- **Saving tokens.** Passed tests and progress are left out of what Claude reads from builds, tests and installs.
- Tokens and cost by month.

## 0.3.0

- The limits stand in the band above the prompt in VS Code and the desktop app.
- The time of the session, and bars that fit a narrow window.

## 0.2.0

- Settings, token statistics and the limits of the account.

## 0.1.0

- The context and the session and weekly limits, with their resets, under the prompt.
