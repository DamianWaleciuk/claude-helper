<div align="center">

# Session Helper

**Know how much is left, before it runs out.**<br>
Context, limits and their resets, always in sight in Claude Code.

![Plugin for Claude Code](https://img.shields.io/badge/plugin_for-Claude_Code-d97757)
![Terminal, desktop app and VS Code](https://img.shields.io/badge/runs_in-terminal_·_desktop_·_VS_Code-5b8def)
![7 languages](https://img.shields.io/badge/speaks-7_languages-7fc98b)
![Uses no tokens](https://img.shields.io/badge/tokens_used-none-b07cff)
![Everything stays on your computer](https://img.shields.io/badge/storage-local_only-8e8e99)

![A terminal with a row of bars under the prompt: the context fills up and turns from green to red, two agents come and go, and after the conversation is compacted the context is green again](media/terminal.gif)

[Install](#-install) · [What you see](#-what-you-see) · [Where it runs](#-where-it-runs) · [Statistics](#-statistics) · [Settings](#%EF%B8%8F-settings) · [Commands](#-commands) · [Privacy](#-tokens-and-privacy) · [Development](#-development) · [License](#-license)

</div>

Session Helper puts the figures you would otherwise look up in `/usage` and `/context` next to your prompt: how full the context is and when auto-compact comes, how much of the session and the week is used, and when each limit resets.

## 📦 Install

It is made and tested with Claude Code 2.1.353. The limits need a Claude subscription; the context and the statistics work without one.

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

</details>

### Or from a clone

```sh
git clone https://github.com/DamianWaleciuk/claude-helper.git
claude --plugin-dir ./claude-helper
```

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
| **Context** | How much of its context the conversation takes, with a red line where auto-compact starts. |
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

![The VS Code panel: the bars above the prompt follow the work, and a press on the chart icon opens the statistics](media/panel.gif)

</div>

Other plugins may draw in the same place. The limits stand below them, with a line between, and the settings move them up or down. They can also be a tab instead, beside tabs for the statistics and the settings.

<div align="center">

![Another plugin above the prompt, a thin line, and the bars below it](media/neighbours.png)

</div>

### Desktop app

A small pane with the same bars. The statistics and the settings open with a command.

<div align="center">

![The desktop app: a small pane with the bars above the prompt](media/desktop.gif)

</div>

## 📈 Statistics

`/limits stats` answers the questions behind the percentages:

| Question | What you get |
| --- | --- |
| **Will it last?** | A forecast for each limit: whether it lasts until the reset or when it runs out, if you go on as you have since it began. |
| **How long until auto-compact?** | The tokens left until then. |
| **Where do the tokens go?** | Input, output and cache for this session, today and the last 7 days, counted since you installed the plugin. |
| **What would it cost?** | An estimate for the session at API prices. On a subscription it is not a bill. |

## ⚙️ Settings

`/limits settings` opens them, with a preview that follows every click. All your windows share them.

<div align="center">

![The settings: the colours change to blue, the bars show what is left, the limits move among other plugins, and the language becomes Japanese and English again](media/settings.gif)

</div>

| Group | What you can change |
| --- | --- |
| **General** | The language: English, Polish, German, Spanish, French, Japanese or Brazilian Portuguese. In VS Code, where the limits stand and in which order among other plugins. |
| **What is shown** | Which bars, with or without amounts and the auto-compact line, the percentage used or left, the time to a reset or its hour. |
| **Look** | Four palettes, one of them safe for colour-blind eyes, the width of the bars, full or short names, and how early the colours warn. |
| **Claude Code** | Settings of Claude Code itself: auto-compact and its window, the model, the default permissions, the answer style and a few switches. |

> [!NOTE]
> The **Claude Code** group changes Claude Code for good, as `/config` and `/autocompact` do. The compaction window is a share of your model's context, which can be 200k or 1M tokens depending on the model and, for some, on your plan. Claude Code takes no less than 100k tokens and keeps the window for each model separately. Settings that are locked in your Claude Code are not listed.

## 💬 Commands

| Command | What it does |
| --- | --- |
| `/limits` | Opens the panel with the bars. |
| `/limits stats` | Opens the statistics. |
| `/limits settings` | Opens the settings. |
| `/limits language <code>` | Changes the language: `en`, `pl`, `de`, `es`, `fr`, `ja` or `pt`. |

## 🔒 Tokens and privacy

| | What happens |
| --- | --- |
| **Tokens** | None are used. No model runs for this plugin. |
| **Where the figures come from** | Claude Code itself. Every 5 minutes, once for all your windows, the plugin runs `claude -p /usage` in the background, which asks Anthropic for your limits, and `claude auth status`, which names your plan. |
| **Your login** | The plugin never reads your login token. The answer about your account also holds your e-mail address; only the name of the plan is kept. |
| **Stored** | On your computer only, in `~/.claude/plugins/store/`: the limits, the plan, tokens by day and your settings. Never prompts, answers or names of files. |

## 🔧 Development

```sh
npm install
claude --plugin-dir .    # try it live; also writes the types the check needs
npm run check            # types, validation and tests
npm run media            # makes the pictures of this page again, with Chrome or Edge
```

The code is split by feature, with clean layers inside each. The architecture, how to add a feature and how versions are made are in [CLAUDE.md](CLAUDE.md).

## 📄 License

Copyright © 2026 Damian Walęciuk. All rights reserved.

Session Helper is free to install and use, at work too, and you may change your own copy. You may not redistribute or sell it, or use its code, design or texts elsewhere, without written permission. The full terms are in [LICENSE](LICENSE).

<sub>The pictures on this page are drawn by the plugin's own code, with made-up figures and conversations that go faster than real ones. They are not recordings, and the windows around the bars are simplified.</sub>
