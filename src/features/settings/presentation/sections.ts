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
/** `one`: a choice among these; `many`: each is on or off. */
export type Row = { title: string; kind: 'one' | 'many'; choices: Choice[] }
export type Section = { id: 'general' | 'content' | 'look' | 'claude'; title: string; rows: Row[] }

/** The sign before a choice. All are as wide, so nothing moves with a click. */
export const signOf = (kind: Row['kind'], isChosen: boolean): string =>
  kind === 'one' ? (isChosen ? '●' : '○') : isChosen ? '☑' : '☐'

const own = (change: (held: Settings) => Partial<Settings>): Target => ({ of: 'plugin', change })

/** `hasModels`: the account has a limit of a single model. */
export const sectionsOf = (settings: Settings, words: Words, hasModels: boolean): Section[] => {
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
        row(words.colors, 'colors', value => ({ swatch: PALETTES[value as Settings['colors']].ok.ground })),
        row(words.barWidth, 'barWidth'),
        row(words.labels, 'labels'),
        row(words.warnings, 'warnings', thresholds),
      ],
    },
  ]
}
