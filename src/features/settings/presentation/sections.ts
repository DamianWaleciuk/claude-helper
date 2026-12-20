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
  target: Target
}
/** `one`: a choice among these; `many`: each is on or off; `do`: what a press does. `note` tells how it stands. */
export type Row = { title: string; kind: 'one' | 'many' | 'do'; choices: Choice[]; note?: string }
export type Section = { id: 'general' | 'content' | 'look' | 'claude'; title: string; rows: Row[] }

/** The sign before a choice. All are as wide, so nothing moves with a click. */
export const signOf = (kind: Row['kind'], isChosen: boolean): string =>
  kind === 'do' ? '' : kind === 'one' ? (isChosen ? '● ' : '○ ') : isChosen ? '☑ ' : '☐ '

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
  const row = (title: string, key: ChoiceKey, more: (value: string) => Partial<Choice> = () => ({})): Row => ({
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
          choices: [move('order-up', `▲ ${words.up}`, below + 1), move('order-down', `▼ ${words.down}`, below - 1)],
          note: band.map(name => (name === plugin ? `[${words.limits}]` : name)).join(' → '),
        }]
      : []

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
          title: words.alerts,
          kind: 'many',
          choices: [
            {
              key: 'alerts-limits',
              label: words.limitAlerts,
              isChosen: settings.hasLimitAlerts,
              target: own(held => ({ hasLimitAlerts: !held.hasLimitAlerts })),
            },
            {
              key: 'alerts-cache',
              label: words.cacheAlert,
              isChosen: settings.hasCacheAlert,
              target: own(held => ({ hasCacheAlert: !held.hasCacheAlert })),
            },
          ],
        },
        ...places,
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
        row(words.barWidth, 'barWidth'),
        row(words.labels, 'labels'),
        row(words.warnings, 'warnings', thresholds),
      ],
    },
  ]
}
