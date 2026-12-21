import type { HelperMeterId, HelperSettings } from '../../../types'
import { DEFAULT_LANGUAGE, readLanguage } from '../i18n/languages'

export type Settings = HelperSettings
export type MeterId = HelperMeterId

/** The settings that are one of a few words. */
export type ChoiceKey = 'resetFormat' | 'warnings' | 'percentage' | 'labels' | 'barWidth' | 'colors' | 'stateAlert' | 'doneAfterMinutes'

/** Their choices, in the order shown. */
export const CHOICES: { readonly [K in ChoiceKey]: readonly Settings[K][] } = {
  resetFormat: ['countdown', 'clock'],
  warnings: ['early', 'normal', 'late'],
  percentage: ['used', 'remaining'],
  labels: ['full', 'short'],
  barWidth: ['narrow', 'normal', 'wide'],
  colors: ['green', 'blue', 'violet', 'colorBlind'],
  stateAlert: ['off', 'waiting', 'all'],
  doneAfterMinutes: [1, 5, 15],
}

export const METER_IDS: readonly MeterId[] = ['context', 'agents', 'session', 'weekly', 'models', 'duration']

/** From which percentage used a bar begins to turn red, and from which it is red. */
export const THRESHOLDS: Readonly<Record<Settings['warnings'], { warning: number; error: number }>> = {
  early: { warning: 60, error: 80 },
  normal: { warning: 80, error: 90 },
  late: { warning: 85, error: 95 },
}

export const DEFAULT_SETTINGS: Settings = {
  language: DEFAULT_LANGUAGE,
  resetFormat: 'countdown',
  warnings: 'normal',
  hidden: [],
  barWidth: 'normal',
  colors: 'green',
  labels: 'full',
  percentage: 'used',
  hasDetails: true,
  hasCompactLine: true,
  isTrimming: true,
  isKeeping: true,
  isPlainDashes: true,
  hasLimitAlerts: true,
  hasCacheAlert: true,
  stateAlert: 'all',
  doneAfterMinutes: 15,
  hasStuckAlert: true,
  hasAdvice: true,
  hasProjects: false,
  hasRhythm: true,
  hasContextAdvice: true,
  hasHandoff: true,
  rowsBelow: 0,
}

/** Saved settings, with the default for whatever is missing or unknown. */
export const parseSettings = (saved: unknown): Settings => {
  const from = (typeof saved === 'object' && saved !== null ? saved : {}) as Partial<Record<keyof Settings, unknown>>
  const hidden = Array.isArray(from.hidden) ? from.hidden : []
  const choice = <K extends ChoiceKey>(key: K): Settings[K] =>
    CHOICES[key].find(one => one === from[key]) ?? DEFAULT_SETTINGS[key]
  return {
    language: (typeof from.language === 'string' ? readLanguage(from.language) : undefined) ?? DEFAULT_LANGUAGE,
    resetFormat: choice('resetFormat'),
    warnings: choice('warnings'),
    hidden: METER_IDS.filter(id => hidden.includes(id)),
    barWidth: choice('barWidth'),
    colors: choice('colors'),
    labels: choice('labels'),
    percentage: choice('percentage'),
    hasDetails: from.hasDetails !== false,
    hasCompactLine: from.hasCompactLine !== false,
    isTrimming: from.isTrimming !== false,
    isKeeping: from.isKeeping !== false,
    isPlainDashes: from.isPlainDashes !== false,
    hasLimitAlerts: from.hasLimitAlerts !== false,
    hasCacheAlert: from.hasCacheAlert !== false,
    stateAlert: choice('stateAlert'),
    doneAfterMinutes: choice('doneAfterMinutes'),
    hasStuckAlert: from.hasStuckAlert !== false,
    hasAdvice: from.hasAdvice !== false,
    hasProjects: from.hasProjects === true,
    hasRhythm: from.hasRhythm !== false,
    hasContextAdvice: from.hasContextAdvice !== false,
    hasHandoff: from.hasHandoff !== false,
    rowsBelow: Number.isInteger(from.rowsBelow) ? Math.max(0, from.rowsBelow as number) : 0,
  }
}

/** Shows or hides a bar. One that is always there stays: agents and limits of models may be missing. */
export const toggleMeter = (hidden: readonly MeterId[], id: MeterId): MeterId[] => {
  if (hidden.includes(id)) return hidden.filter(one => one !== id)
  const next = [...hidden, id]
  return (['context', 'session', 'weekly'] as const).some(one => !next.includes(one)) ? next : [...hidden]
}
