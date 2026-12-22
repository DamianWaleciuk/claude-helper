<div align="center">

# Session Helper

**Know how much is left, before it runs out.**<br>
A helper plugin for Claude Code: context, limits and their resets, always in sight.<br>
[github.com/DamianWaleciuk/claude-helper](https://github.com/DamianWaleciuk/claude-helper)

![Plugin for Claude Code](https://img.shields.io/badge/plugin_for-Claude_Code-d97757)
![Terminal, desktop app and VS Code](https://img.shields.io/badge/runs_in-terminal_·_desktop_·_VS_Code-5b8def)
![7 languages](https://img.shields.io/badge/speaks-7_languages-7fc98b)
![Runs no model](https://img.shields.io/badge/model_runs-none-b07cff)
![Everything stays on your computer](https://img.shields.io/badge/storage-local_only-8e8e99)

![A terminal with a row of bars under the prompt: the context fills up and turns from green to red, two agents come and go, and after the conversation is compacted the context is green again](media/terminal.gif)

[Install](#-install) · [Features](#-features) · [Questions](#-questions-it-answers) · [What you see](#-what-you-see) · [Where it runs](#-where-it-runs) · [Statistics](#-statistics) · [Context](#-what-fills-the-context) · [Saving tokens](#-saving-tokens) · [Alerts](#-alerts) · [Compaction](#-compaction) · [Plain dashes](#-plain-dashes) · [Note](#-a-note-across-a-break) · [Settings](#%EF%B8%8F-settings) · [Commands](#-commands) · [Privacy](#-tokens-and-privacy) · [Development](#-development) · [License](#-license)

</div>

Session Helper is a helper plugin for Claude Code (its repository is [claude-helper](https://github.com/DamianWaleciuk/claude-helper) on GitHub). It puts the figures you would otherwise look up in `/usage` and `/context` next to your prompt: how full the context is and when auto-compact comes, how much of the session and the week is used, and when each limit resets. Around that it counts your tokens and their cost, has Claude read less noise from builds and tests, and tells you when a limit runs low or Claude waits for you.

It runs wherever Claude Code does: the terminal, the VS Code extension and the desktop app.

## ✨ Features

| | Feature | What it does |
| --- | --- | --- |
| 📊 | [**Bars by the prompt**](#-what-you-see) | The context with the line where auto-compact starts, the agents at work, the session and weekly limits and the limit of a model, each with its reset. They turn from green to red as they fill. |
| 📈 | [**Statistics**](#-statistics) | Tokens used and saved and their estimated cost: this session, today, 7 and 30 days, by month and for all time. Who used them, and whether each limit lasts until its reset. |
| ⏰ | [**Busy days and hours**](#-busy-days-and-hours) | Charts of the days of the week and the hours of the day by what they cost, week by week or 8 weeks together. |
| 🗓️ | [**Calendar of the month**](#%EF%B8%8F-the-month-and-its-calendar) | Each day shaded by what it cost, month after month. |
| 💡 | [**Advice of the week**](#-advice-of-the-week) | The one thing that would save the most this week. |
| 📁 | [**Projects**](#-projects) | What each project you work in cost. |
| 🧩 | [**What fills the context**](#-what-fills-the-context) | The parts of the context as shares of the window, the largest single things, and advice on what to drop. |
| ✂️ | [**Saving tokens**](#-saving-tokens) | Passed tests and progress are left out of what Claude reads from builds, tests and installs. |
| 🔔 | [**Alerts**](#-alerts) | A limit that runs low or resets, an expired cache, Claude waiting for you or done, a call auto mode could not judge. |
| 🧷 | [**Compaction**](#-compaction) | Asks for a summary that keeps what you told Claude word for word, the decisions and what was dropped with their reasons, and exact names and figures. |
| ➖ | [**Plain dashes**](#-plain-dashes) | Claude writes the plain `-` alone: in answers, code, files and commits, never a long dash. |
| 📝 | [**A note across a break**](#-a-note-across-a-break) | `/helper handoff` has Claude write down where the work stands, and `/helper resume` brings it into a new conversation. |
| ⚙️ | [**Settings**](#%EF%B8%8F-settings) | Seven languages, four palettes, what is shown and what you are told. |

## ❓ Questions it answers

| If you ask | Session Helper |
| --- | --- |
| How much of my Claude Code limit is left, and when does it reset? | Shows the [session and weekly limits](#-what-you-see) with their resets beside the prompt, and [alerts you](#-alerts) before one runs out. |
| How full is the context, and when does auto-compact start? | Shows the [context bar](#-what-you-see) with a line where auto-compact starts, and [what fills it](#-what-fills-the-context). |
| Where do my tokens go, and what would they cost? | Counts them [by day, month and project](#-statistics), with who used them: the conversation or each agent. |
| Will my limit last until it resets? | Tells [the pace](#-who-used-it-and-the-pace) of each limit. |
| How can Claude Code use fewer tokens? | Leaves [passed tests and progress](#-saving-tokens) out of what Claude reads, and gives [advice of the week](#-advice-of-the-week). |
| How do I keep my decisions through a compaction? | Asks for [a summary](#-compaction) that keeps them word for word. |
| How do I carry the work over to a new conversation? | Writes [a note](#-a-note-across-a-break) of where it stands, for the next one. |
| How do I stop Claude writing long dashes? | Has Claude write [the plain hyphen](#-plain-dashes) alone. |

## 📦 Install

It needs Claude Code 2.1.353 or later. The limits need a Claude subscription; the context and the statistics work without one. Choose one of the three ways:

### From VS Code

Search for **Session Helper** in the Extensions view, or get it from the [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=NYNCORE.session-helper). It brings Claude Code along and asks to add the plugin to it; then start a new Claude Code conversation. The Command Palette has **Session Helper: Update in Claude Code** and **Session Helper: Remove from Claude Code** too.

### From the marketplace

In Claude Code, type:

```
/plugin install session-helper --marketplace DamianWaleciuk/claude-helper
```

<details>
<summary>From the shell, updates and removing it</summary>

```sh
claude plugin marketplace add DamianWaleciuk/claude-helper
claude plugin install session-helper@session-helper

claude plugin update session-helper@session-helper       # get a new version
claude plugin uninstall session-helper@session-helper    # remove it
```

Claude Code can update it by itself: turn on auto-update for the marketplace in `/plugin`.

</details>

### Or from a clone

Get the code and point Claude Code at it:

```sh
git clone https://github.com/DamianWaleciuk/claude-helper.git
claude --plugin-dir ./claude-helper
```

`git pull` brings a new version.

<details>
<summary>Use the clone in every session, VS Code included</summary>

Put the folder in `~/.claude/settings.json`:

```json
{
  "env": {
    "CLAUDE_CODE_PLUGIN_DIRS": "/path/to/claude-helper"
  }
}
```

</details>

There is nothing to set up: the bars are there when the next session starts.

## 📊 What you see

| Bar | What it tells |
| --- | --- |
| **Context** | How much of its context the conversation takes, with a red line where auto-compact starts. The percentage is of the whole window of the model, so 280k of 1M are 28%, whatever compaction window you set; the line shows where that one ends. Tools that count against the compaction window show more for the same context. |
| **Agents** | While agents work: the fullest context among them, and how many there are. Where you can open an agent's conversation, in VS Code and the desktop app, you see that agent's context. |
| **Session** | How much of the 5-hour limit is used, and the time to its reset. |
| **Week** | The same for the weekly limit. |
| **Fable** | The weekly limit of a single model, only if your account has one. |
| **Time** | How long the session has lasted, in hours and minutes. A resumed session counts from its first start, and `/clear` starts over. |

<div align="center">

<img src="media/bars.png" width="560" alt="Five bars: green at 42%, amber at 82%, nearly red at 87%, red at 93%, and a green one with a red line where auto-compact starts">

</div>

From 80% a limit turns red little by little, and from 90% it is red; the settings make that earlier or later. The context goes by what is left: it begins 20,000 tokens before auto-compact, and is red from 5,000.

## 💻 Where it runs

Everything fits on one line. As the window gets narrower, the bars shrink first. Then the names move above the bars, and in a very narrow window the bars take more than one row. In the terminal, which has one line for them, the names are shortened instead.

### Terminal

A row under the prompt, as in the picture at the top. If you have a status line of your own, it stays, with the bars below it.

### VS Code

The bars stand right above the prompt. 📊 opens the statistics and ⚙️ the settings; a second press closes them.

<div align="center">

![The VS Code panel: the bars above the prompt follow the work, a press on the chart icon opens the statistics, and in a narrow window the names move above the bars](media/panel.gif)

</div>

Other plugins may draw in the same place. The limits stand below them, with a line between, and the settings move them up or down.

<div align="center">

![Another plugin above the prompt, a thin line, and the bars below it](media/neighbours.png)

</div>

### Desktop app

The same bars right above the message box of a local session in the Code tab, with 📊 and ⚙️ beside them. Cloud sessions run on another computer, so a plugin installed on yours is not there.

<div align="center">

![The desktop app: the bars above the message box](media/desktop.gif)

</div>

## 📈 Statistics

`/helper stats` opens one pane that answers the questions behind the percentages. Each part of it is below.

| Question | Where it is answered |
| --- | --- |
| 🔢 **Where do the tokens go, and what would they cost?** | [Tokens, savings and cost](#-tokens-savings-and-cost) |
| 🤖 **What used it up? Will it last?** | [Who used it, and the pace](#-who-used-it-and-the-pace) |
| ⏰ **When do you work the most?** | [Busy days and hours](#-busy-days-and-hours) |
| 🗓️ **Which month took the most, and which days of it?** | [The month and its calendar](#%EF%B8%8F-the-month-and-its-calendar) |
| 💡 **What would save the most?** | [Advice of the week](#-advice-of-the-week) |
| 📁 **Which project cost what?** | [Projects](#-projects) |

> [!NOTE]
> Tokens and cost are counted from the day you install the plugin, so earlier months are not there. **All time** is everything since that day: nothing of it is forgotten.

### 🔢 Tokens, savings and cost

<div align="center">

<img src="media/stats-tokens.png" width="860" alt="Three tables: the tokens used as input, output and from the cache; the tokens saved now and before; and the plan with the estimated cost. Each has rows for this session, today, 7 days, 30 days and all time">

</div>

| Table | What it tells |
| --- | --- |
| **Used tokens** | Input, output and cache for this session, today, the last 7 and 30 days, as many days before them, and all time. |
| **Saved tokens** | What Claude was spared by [leaving out passed tests and progress](#-saving-tokens), at about 4 characters a token, each beside the same time before. |
| **Plan and cost** | Your plan, and an estimate at API prices, each beside the same time before. On a subscription it is not a bill. |

### 🤖 Who used it, and the pace

<div align="center">

<img src="media/stats-spending.png" width="760" alt="Three cards: the share of the conversation and of two agents with their models and how often a cache was rebuilt; the pace of the session and weekly limits; and the context with the tokens left to auto-compact">

</div>

| Card | What it tells |
| --- | --- |
| **What used it up** | The share of the conversation and of each agent, with its model, and how often a cache that had expired was written anew. The share of all agents today, in 7 and in 30 days. |
| **At this pace** | A forecast for each limit: whether it lasts until the reset or when it runs out, if you go on as you have since it began. |
| **Context** | How full it is, and the tokens left until auto-compact. |

The shares go by the estimated cost, as Claude Code does not tell how much of a limit an agent took. An agent's cache lasts 5 minutes: one that waits longer, for a build or for another agent, pays for its whole context again.

### ⏰ Busy days and hours

<div align="center">

<img src="media/stats-busy.png" width="680" alt="The busy times twice: 8 weeks together, with Saturday and the hours from 20 to 23 the busiest, and beside it one week alone">

</div>

| Chart | What it shows |
| --- | --- |
| **Days of the week** | Seven columns, Monday first. |
| **Hours of the day** | Twenty-four columns, 0 to 23, in your own time zone. |

Under them is one line with the busiest day, the busiest 3 hours in a row and the share of the weekend, for example `Most: Saturday 25% · 20-23 32% · Weekend 39%`.

- **◀ and ▶** step through the weeks. The card opens on the last **8 weeks** together; a step back is this week alone, from Monday to Sunday, then each of the 7 before it.
- **It goes by the estimated cost, not by time.** An hour in which Claude did much weighs more than one of small talk.
- **A turn is counted in the hour it ended in**, as its cost is known only then.
- **The days of the week are there at once**, from the days already counted. The hours are counted from the day this version is installed, and the card says from which day it has them. Hours older than 8 weeks are forgotten.
- **The settings turn it off**, and the calendar with it; the hours are counted either way.

### 🗓️ The month and its calendar

<div align="center">

<img src="media/stats-month.png" width="360" alt="January 2026: input, output, cache, saved tokens and cost of the whole month beside the month before, and under them a calendar whose days are the deeper green the more they cost">

</div>

- **◀ and ▶** go from one month to another, back to the first one counted.
- **The table** has the tokens, what was saved and the cost of the whole month, beside the month before it.
- **The calendar** shades each day by what it cost beside the heaviest day of that month, in the colours you chose for the bars. A day with nothing counted keeps the palest shade.
- **Older months** are one sum: the calendar is there for the months whose days are still kept apart, which are the last 62 days, and says so where they are not.

### 💡 Advice of the week

Above the tables the pane may name the one thing that would save most this week, which is today and the 6 days before it. It takes the first rule that holds, and none if none does; it says nothing before 7 days are counted, or for a week that cost nothing. The same words come once as a short notice in each weekly window.

| Rule | The advice |
| --- | --- |
| More than 20% of the week's input was written anew to a cache that had expired | How many tokens went to it |
| Agents took more than 60% of the cost | Their share |
| One project took more than 70% of the cost of two or more | Its name and share |
| The week cost more than 150% of the week before | How much more |
| Saving tokens is off | That it is |

These lines are first guesses: the store of the machine they were set on held 2 days, so no week could be tried against them.

### 📁 Projects

A table of the projects you work in: today, 7 days, 30 days and the share of the cost of the 30 days, five rows and the rest as "others", and by month in the month view. It is off by default, and the settings turn it on. It is counted from the day this version is installed, whether it is shown or not. The paths of the projects stay in the plugin's store.

## 🧩 What fills the context

`/helper context` opens a pane with the bar of the context and what it holds: the conversation, the results of tools, the built-in tools, MCP servers, skills, memory files, agents and the system prompt, each as a share of the window. Under them are the largest single things, for example a server, the results of one tool or a memory file.

<div align="center">

<img src="media/context.png" width="760" alt="The context pane: the bar at 59%, eight parts with their share of the window, the largest single things, and one line of advice about a server nothing used">

</div>

When something stands out, one line says so, and only one:

| Line | When |
| --- | --- |
| **An MCP server nothing used** | Its loaded tools take 5,000 tokens or more and no call of it was made in this conversation |
| **Results of one tool** | They are more than half of the conversation |
| **Memory files** | They take 10,000 tokens or more together; the largest is named |

The half is measured: on the 245 conversations with over 50,000 characters of tool results among the last 30 days on this machine (20 December 2026), a share of 40% named a tool in 49% of them, nearly half, and 50% in 32%, so it is told only of a tool that really dominates. Characters are a rough proxy for tokens. The 5,000 and the 10,000 are starting values that have not been measured.

The pane only tells. It changes nothing, and the settings turn the advice off. The figures are counted on this machine, with no request and no tokens.

## ✂️ Saving tokens

When Claude runs tests, a build or an installation, much of what comes back can be lines that say all is well. Session Helper takes those out before Claude reads them.

**How it works**

1. Claude runs a command, such as `npm test` or `cargo build`. Commands it runs to read something, such as `cat` or `git diff`, are left alone.
2. The plugin takes out the lines it knows: passed tests, and the progress of builds and downloads. Failures, warnings, sums and every line it does not know stay word for word. A command that failed is passed on whole.
3. Claude is told how many lines are missing, and gets them all by running the command again with `# full` at its end.

It knows the output of Jest, Vitest, Mocha, Node.js, Bun, Deno, pytest, unittest, pip, Cargo, Nextest, Go, Gradle, Maven, .NET, GoogleTest, CTest, CMake, Ninja, Make, `configure`, Meson, Bazel, Flutter, Xcode, ScalaTest, sbt, scalafmt, PHPUnit, Composer, Prettier, Docker and apt, also when Pixi, Turbo, Nx or `xvfb-run` start them. The statistics show how much it has saved you. It is on from the start, and one click in the settings turns it off.

**How much it saves**

| Language | Commands | Shortened | Tokens before | Tokens after | Saved |
| --- | ---: | ---: | ---: | ---: | ---: |
| **Kotlin** | 28 | 11 | 51,614 | 15,689 | **70%** |
| **C and C++** | 120 | 72 | 218,368 | 64,864 | **70%** |
| **Rust** | 30 | 19 | 33,730 | 11,896 | **65%** |
| **Dart and Flutter** | 6 | 2 | 6,489 | 3,155 | **51%** |
| **Java** | 17 | 10 | 29,670 | 18,144 | **39%** |
| **Projects that use Pixi** | 34 | 6 | 30,877 | 21,268 | **31%** |
| **Go** | 4 | 1 | 2,797 | 1,961 | **30%** |
| **TypeScript** | 20 | 2 | 16,943 | 12,807 | **24%** |
| **JavaScript** | 27 | 1 | 22,306 | 17,525 | **21%** |
| **Python** | 14 | 4 | 8,589 | 6,777 | **21%** |
| **PHP** | 17 | 7 | 33,940 | 26,691 | **21%** |
| **Scala** | 24 | 4 | 19,770 | 17,349 | **12%** |
| **C#** | 4 | 2 | 7,704 | 7,095 | **8%** |
| Ruby, Elixir, Swift | 13 | 0 | 15,764 | 15,764 | 0% |

The figures come from the public build logs of 58 well-known projects on GitHub, read on 20 December 2026: what Claude would read of each test, build and installation, with and without the plugin, at about 4 characters a token. Over all of them it is 52%. They are about the output of these commands, not about your whole usage: where Claude mostly reads files and seldom builds, as on the machine this is written on, such output is a small part of what commands print. `npm run savings` measures them again.

## 🔔 Alerts

| When | What you are told |
| --- | --- |
| **A limit is about to run out** | Once half of it is used and, at your pace, it runs out soon: within an hour for the session, within a day and a half for the week. Once before each reset, in each window. |
| **A limit is reset** | A notification of your system, if at least 80% was used. One window sends it, not all of them. |
| **The prompt cache expired** | As you begin to type after a long break: how many tokens your next message writes again. From 50,000 tokens on, so you can still start a new conversation instead. |
| **Claude waits for you** | In VS Code and the desktop app, if it waits for your consent or your answer and you do not come back within 15 seconds. It is dropped if you do. |
| **Claude is done** | The same, after a turn that lasted 15 minutes or longer. The settings offer 1 and 5 minutes. |
| **Auto mode did not judge a call** | A short notice, wherever there is a screen to show it (not `claude -p`), once until Claude Code judges again, only for the main conversation. It says that the safety check of auto mode did not answer, so Claude may stop or ask you before a tool call. The plugin only tells you: it never approves or refuses a call, and the verdict stays Claude Code's. |

The settings turn off the first two together, and each of the others on its own.

**Why 15 minutes.** On this machine, over the last 30 days (428 conversations, agents and `claude -p` left out, read on 20 December 2026), a turn of 1 minute or more came 36 times on the median day, one of 5 minutes 18 times, and one of 15 minutes 7 times, on the busiest day 24. Only the last is rare enough to be news. This is one person's habit, so the settings keep the shorter ones.

## 🧷 Compaction

When Claude Code compacts the conversation, by itself or on `/compact`, Session Helper asks for a summary that keeps word for word what you told Claude to do and not to do, the decisions with their reasons, what was tried and dropped and why, and exact names and figures. It only adds this request: the summary is still made by Claude Code. What you write after `/compact` yourself is followed alone, and one click in the settings turns it off.

**What it changes.** Most summaries are good without it. Now and then one shortens a long list of decisions to a few examples, and the rest is gone. In a test with a made-up conversation of 80 decisions, compacted twice, that happened in 1 of 8 tries without the request and in none of 8 with it. This is a small test, with Claude Haiku only, so take it as a sign and not as proof. The summaries were about 1,300 tokens longer.

**What was dropped.** Without the reason an approach was dropped for, Claude may come back to it after a compaction. Here the summary of Claude Code does well alone: in a made-up debugging conversation with 14 approaches tried and dropped, compacted twice, every approach was kept with its reason in 12 of 12 tries with the request and in 12 of 12 without, 8 of each with the reason only in one line of a log. So the request is a safeguard for the long lists above, not for this. Claude Haiku only, measured on 22 December 2026.

## ➖ Plain dashes

Claude likes the long dash, and text full of it reads as written by a machine. Session Helper has Claude write the plain hyphen `-` alone, in three ways:

- **It is told so.** One rule at the end of the system prompt, about 60 tokens, which stay in the prompt cache.
- **Its answer is put right as it streams.** Every other dash (em, en, the Unicode hyphens, the minus) becomes `-` before you see it, and so in the transcript too.
- **What it writes is put right.** The text of `Write`, of `Edit` and of `NotebookEdit`, and the commands that leave text behind: `git commit`, `git tag`, `gh pr`, `gh issue` and `gh release`. The text an edit looks for is left as it is, or it would not be found in the file, and any other command keeps its dashes, as a search for one needs them.

Dashes already in your files stay until Claude writes that text again. One click in the settings turns it off.

## 📝 A note across a break

A long break costs you the cache, not the conversation: the next message pays for the whole context again. Often it is better to start a new conversation, and then Claude knows nothing of the work. The note carries it over.

1. `/helper handoff` asks Claude to write what the next conversation needs: the goal, what is done and under way, the next step, every decision with its reason, what was dropped and why, and exact names. It costs one turn, sent as if you had typed it.
2. The answer is kept by the plugin, on this machine, for the project you are in. It is not written into the repository.
3. In a new conversation of the same project, `/helper resume` puts the note in the prompt box. You read it and send it.

A new conversation is told once that a note is waiting, if it is younger than 7 days. The settings turn these reminders off.

**What is measured.** Nothing yet. The wording of the note has not been tried on conversations compacted and resumed, with and without it, as the [compaction](#-compaction) was, so take it as a first try. The wording is changed only by such a measurement.

## ⚙️ Settings

`/helper settings` opens them. The bars stay on top and follow every click, and the buttons under them open one group of settings at a time. All your windows share them.

<div align="center">

![The settings: the colours change to blue, the bars show what is left, and the language becomes Japanese and English again](media/settings.gif)

</div>

| Group | What you can change |
| --- | --- |
| **General** | The language: English, Polish, German, Spanish, French, Japanese or Brazilian Portuguese. Whether to [save tokens](#-saving-tokens), what a [compaction](#-compaction) keeps, and [plain dashes](#-plain-dashes). A link to this documentation. In VS Code and the desktop app, the order of the limits among other plugins. |
| **What is shown** | Which bars, with or without amounts and the auto-compact line, the percentage used or left, the time to a reset or its hour. |
| **Look** | Four palettes, one of them safe for colour-blind eyes, the width of the bars, full or short names, and how early the colours warn. |
| **Alerts and advice** | Alerts for the limits and an expired cache; what to tell you while Claude works without you (never, when it waits, or when it waits or is done) and after how long a turn it is done; a call auto mode could not judge; the advice of the week, the table of projects, and the busy days and hours with the calendar; the advice on the context; the reminders of the note. |
| **Claude Code** | Settings of Claude Code itself: auto-compact and its window, the model, the default permissions, the answer style and a few switches. |

<div align="center">

<img src="media/alerts.png" width="760" alt="The group Alerts and advice: the alerts, what to tell while Claude works without you, auto mode, statistics, context and the note">

</div>

The two rows about Claude working without you are not in the terminal, which tells nothing of the state of Claude.

> [!NOTE]
> The **Claude Code** group changes Claude Code for good, as `/config` and `/autocompact` do. The compaction window is a share of your model's context, which can be 200k or 1M tokens depending on the model and, for some, on your plan. Claude Code takes no less than 100k tokens and keeps the window for each model separately. Settings that are locked in your Claude Code are not listed.

**Why 300k is recommended.** Among the sizes of the compaction window, 300k is marked as recommended where the model has a context that large. It is only marked: the plugin sets nothing unasked, and the window changes on your press alone. The reason is what a long conversation costs: its whole context is read from the cache again on every request. On this machine, over 30 days (336 conversations, 26,941 requests, agents and `claude -p` left out, read on 22 December 2026), reading from the cache was 66% of the estimated cost, and 66% of that at a context of 200k or more. The same conversations were played again with an earlier auto-compact, counting each summary and the context written anew after it, which is 88k on average here and grows by 11k more as files are read again:

| Auto-compact at | Cost | Compactions |
| --- | ---: | ---: |
| As it was (a median of 367k) | 100% | 70 |
| 400k | 96% | 96 |
| **300k** | **89%** | **138** |
| 250k | 86% | 201 |
| 200k | 85% | 342 |
| 150k | 89% | 762 |

At 300k the cost is 11% lower for twice the compactions. Under it they multiply for little more, and at 150k they cost what they save. Each compaction also loses some detail, which no count here shows, so the smaller window is not the better one. These are one person's conversations, at list prices (a token read from the cache costs a tenth of one of input, one written for an hour twice, one of output five times), so yours may differ: `npm run measure` plays your own.

## 💬 Commands

| Command | What it does |
| --- | --- |
| `/helper` | Opens the settings in the terminal, with the bars on top. In the apps the bars are above the prompt already. |
| `/helper stats` | Opens the statistics. |
| `/helper context` | Opens what fills the context. |
| `/helper settings` | Opens the settings. |
| `/helper handoff` | Asks Claude for a [note](#-a-note-across-a-break) of the work, for a new conversation. |
| `/helper resume` | Puts the note of this project in the prompt box. |
| `/helper language <code>` | Changes the language: `en`, `pl`, `de`, `es`, `fr`, `ja` or `pt`. |
| `/limits` | The old name of `/helper`, kept so that it still works: the same, with the same arguments. |

## 🔒 Tokens and privacy

| | What happens |
| --- | --- |
| **Tokens** | No model runs for this plugin. Only the request it adds to a [compaction](#-compaction) takes some: about 200 tokens, and a summary that is longer by some 1,300. The rule of [plain dashes](#-plain-dashes) adds about 60 to the system prompt. `/helper handoff` costs one turn, as it asks Claude for the note. |
| **Where the figures come from** | Claude Code itself. Every 5 minutes, once for all your windows, the plugin runs `claude -p /usage` in the background, which asks Anthropic for your limits, and `claude auth status`, which names your plan. |
| **Your login** | The plugin never reads your login token. The answer about your account also holds your e-mail address; only the name of the plan is kept. |
| **Stored** | On your computer only, in `~/.claude/plugins/store/`: the limits, the plan, tokens and cost by day and month, the cost by hour of the last 8 weeks, the resets you were told of, the projects you work in (their paths, for the table and the note) and your settings. Never prompts, answers or names of files. The names of agents are kept only in the session. |
| **The note** | The answer to `/helper handoff` is kept in the same store, per project, and nowhere else: not in the repository, and nothing is sent. |
| **Measuring** | `npm run measure` reads the conversations on this machine and prints counts only. It sends nothing. |

## 🔧 Development

```sh
npm install
claude --plugin-dir .    # try it live; also writes the types the check needs
npm run check            # types, validation and tests
npm run media            # makes the pictures of this page again, with Chrome or Edge
npm run measure          # counts what the alerts and the advice rest on, from your own conversations; prints counts only
npm run savings          # measures the saved tokens again, from public logs read with gh
```

The code is split by feature, with clean layers inside each: `domain` (rules, no Claude Code in it), `application` (use cases and the ports they need), `infrastructure` (the ports on Claude Code's API) and `presentation` (what is drawn). The architecture, how to add a feature and how versions are made are in [CLAUDE.md](CLAUDE.md), and what changed in each version in [CHANGELOG.md](CHANGELOG.md).

## 📄 License

Copyright © 2026 Damian Walęciuk. All rights reserved.

Session Helper is free to install and use, at work too, and you may change your own copy. You may not redistribute or sell it, or use its code, design or texts elsewhere, without written permission. The full terms are in [LICENSE](LICENSE).

<sub>The pictures on this page are drawn by the plugin's own code, with made-up figures and conversations that go faster than real ones. They are not recordings, and the windows around the bars are simplified.</sub>
