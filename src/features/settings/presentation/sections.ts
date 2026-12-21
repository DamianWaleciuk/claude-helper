import type { Words } from '../../../shared/i18n'
import { LANGUAGE_CODES, LANGUAGES } from '../../../shared/i18n/languages'
import { CHOICES, METER_IDS, THRESHOLDS, toggleMeter } from '../../../shared/settings/settings'
import type { ChoiceKey, Settings } from '../../../shared/settings/settings'
import { PALETTES } from '../../../shared/theme/colors'

/** What a choice changes: a setting of the plugin, or of Claude Code itself. */
export type Target =
  | { of: 'plugin'; change: (held: Settings) => Partial<Settings> }
  | { of: 'claude'; key: string; value: string | boolean }
  | { of: 'window'; tokens: number | null }

export type Choice = {
  key: string
  label: string
  isChosen: boolean
  /** The colour it stands for. */
  swatch?: string
  /** A name of Claude Code's own, shown as Claude Code shows it. */
  isOwnName?: boolean
  target: Target
}
/** `one`: a choice among these; `many`: each is on or off; `do`: what a press does. `note` tells how it stands; `link` leads out of the pane. */
export type Row = { title: string; kind: 'one' | 'many' | 'do'; choices: Choice[]; note?: string; link?: { label: string; href: string } }

/** Where every feature is told of at length. */
export const DOCUMENTATION_URL = 'https://github.com/DamianWaleciuk/claude-helper#readme'
export type Section = { id: 'general' | 'content' | 'look' | 'alerts' | 'claude'; title: string; rows: Row[] }

/** Sentence case, the one standard of every title and button: the first letter capital, in every language. */
export const capitalized = (text: string): string => text.replace(/^\p{Ll}/u, letter => letter.toLocaleUpperCase())

/** What a choice is called on its button: a tick says that it is chosen, or on. */
export const labelOf = (kind: Row['kind'], { label, isChosen, isOwnName }: Choice): string => {
  const shown = isOwnName === true ? label : capitalized(label)
  return kind !== 'do' && isChosen ? `✓ ${shown}` : shown
}

const own = (change: (held: Settings) => Partial<Settings>): Target => ({ of: 'plugin', change })

export type Around = {
  /** The account has a limit of a single model. */
  hasModels: boolean
  /** The limits are in the band above the prompt. */
  isInApp: boolean
  /** The plugins in the band above the prompt, from the top, and which is ours. */
  band: readonly string[]
  plugin: string
}

export const sectionsOf = (settings: Settings, words: Words, { hasModels, isInApp, band, plugin }: Around): Section[] => {
  const row = (title: string, key: Exclude<ChoiceKey, 'stateAlert' | 'doneAfterMinutes'>, more: (value: string) => Partial<Choice> = () => ({})): Row => ({
    title,
    kind: 'one',
    choices: CHOICES[key].map(value => ({
      key: `${key}-${value}`,
      label: words[value],
      isChosen: settings[key] === value,
      target: own(() => ({ [key]: value })),
      ...more(value),
    })),
  })
  const thresholds = (value: string) => {
    const level = value as Settings['warnings']
    return { label: `${words[level]} ${THRESHOLDS[level].warning}/${THRESHOLDS[level].error}%` }
  }

  const below = band.length - 1 - band.indexOf(plugin)
  const move = (key: string, label: string, to: number): Choice => {
    const isPossible = to >= 0 && to < band.length
    return { key, label, isChosen: isPossible, target: own(() => (isPossible ? { rowsBelow: to } : {})) }
  }
  const places: Row[] =
    isInApp && band.includes(plugin) && band.length > 1
      ? [{
          title: words.order,
          kind: 'do',
          choices: [move('order-up', `▲ ${capitalized(words.up)}`, below + 1), move('order-down', `▼ ${capitalized(words.down)}`, below - 1)],
          note: band.map(name => (name === plugin ? `[${words.limits}]` : name)).join(' → '),
        }]
      : []

  const flag = (key: string, label: string, isChosen: boolean, change: (held: Settings) => Partial<Settings>): Choice =>
    ({ key, label, isChosen, target: own(change) })
  const states = { off: words.stateOff, waiting: words.stateWaiting, all: words.stateAll } as const
  // The terminal tells nothing of the state of Claude: there the rows would do nothing.
  const state: Row[] = isInApp
    ? [{
        title: words.whileAway,
        kind: 'one',
        choices: CHOICES.stateAlert.map(value => flag(`state-${value}`, states[value], settings.stateAlert === value, () => ({ stateAlert: value }))),
      }]
    : []
  const done: Row[] =
    isInApp && settings.stateAlert === 'all'
      ? [{
          title: words.doneAfter,
          kind: 'one',
          choices: CHOICES.doneAfterMinutes.map(value =>
            flag(`done-${value}`, words.minutes.replace('{n}', () => String(value)), settings.doneAfterMinutes === value, () => ({ doneAfterMinutes: value }))),
        }]
      : []
  const many = (title: string, choices: Choice[]): Row => ({ title, kind: 'many', choices })
  const alerts: Section = {
    id: 'alerts',
    title: words.alertsAndAdvice,
    rows: [
      many(words.alerts, [
        flag('alerts-limits', words.limitAlerts, settings.hasLimitAlerts, held => ({ hasLimitAlerts: !held.hasLimitAlerts })),
        flag('alerts-cache', words.cacheAlert, settings.hasCacheAlert, held => ({ hasCacheAlert: !held.hasCacheAlert })),
      ]),
      ...state,
      ...done,
      many(words.autoMode, [flag('alerts-stuck', words.stuckAlert, settings.hasStuckAlert, held => ({ hasStuckAlert: !held.hasStuckAlert }))]),
      many(words.stats, [
        flag('stats-advice', words.adviceOfWeek, settings.hasAdvice, held => ({ hasAdvice: !held.hasAdvice })),
        flag('stats-projects', words.projectsTable, settings.hasProjects, held => ({ hasProjects: !held.hasProjects })),
        flag('stats-rhythm', words.busyTimes, settings.hasRhythm, held => ({ hasRhythm: !held.hasRhythm })),
      ]),
      many(words.context, [flag('context-advice', words.contextAdvice, settings.hasContextAdvice, held => ({ hasContextAdvice: !held.hasContextAdvice }))]),
      many(words.noteTitle, [flag('handoff-hints', words.handoffHints, settings.hasHandoff, held => ({ hasHandoff: !held.hasHandoff }))]),
    ],
  }

  return [
    {
      id: 'general',
      title: words.general,
      rows: [
        {
          title: words.language,
          kind: 'one',
          choices: LANGUAGE_CODES.map(language => ({
            key: `language-${language}`,
            label: LANGUAGES[language].own,
            isChosen: settings.language === language,
            target: own(() => ({ language })),
          })),
        },
        {
          title: words.saveTokens,
          kind: 'many',
          choices: [{
            key: 'is-trimming',
            label: words.trimming,
            isChosen: settings.isTrimming,
            target: own(held => ({ isTrimming: !held.isTrimming })),
          }],
        },
        {
          title: words.whenCompacting,
          kind: 'many',
          choices: [{
            key: 'is-keeping',
            label: words.keeping,
            isChosen: settings.isKeeping,
            target: own(held => ({ isKeeping: !held.isKeeping })),
          }],
        },
        {
          title: words.writing,
          kind: 'many',
          choices: [{
            key: 'is-plain-dashes',
            label: words.plainDashes,
            isChosen: settings.isPlainDashes,
            target: own(held => ({ isPlainDashes: !held.isPlainDashes })),
          }],
        },
        ...places,
        { title: words.help, kind: 'do', choices: [], link: { label: words.documentation, href: DOCUMENTATION_URL } },
      ],
    },
    {
      id: 'content',
      title: words.content,
      rows: [
        {
          title: words.shown,
          kind: 'many',
          choices: METER_IDS.filter(id => id !== 'models' || hasModels).map(id => ({
            key: `shown-${id}`,
            label: words[id],
            isChosen: !settings.hidden.includes(id),
            target: own(held => ({ hidden: toggleMeter(held.hidden, id) })),
          })),
        },
        {
          title: words.extras,
          kind: 'many',
          choices: [
            {
              key: 'shown-details',
              label: words.details,
              isChosen: settings.hasDetails,
              target: own(held => ({ hasDetails: !held.hasDetails })),
            },
            {
              key: 'shown-compact-line',
              label: words.compactLine,
              isChosen: settings.hasCompactLine,
              target: own(held => ({ hasCompactLine: !held.hasCompactLine })),
            },
          ],
        },
        row(words.percentage, 'percentage'),
        row(words.resetTime, 'resetFormat'),
      ],
    },
    {
      id: 'look',
      title: words.look,
      rows: [
        row(words.colors, 'colors', value => ({ swatch: PALETTES[value as Settings['colors']].ok.used.ground })),
        row(words.barWidth, 'barWidth', value => (value === 'normal' ? { label: words.normalWidth } : {})),
        row(words.labels, 'labels'),
        row(words.warnings, 'warnings', thresholds),
      ],
    },
    alerts,
  ]
}
