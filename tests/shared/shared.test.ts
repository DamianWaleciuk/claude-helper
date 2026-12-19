import { expect, test } from 'claude-code/testing'

import { wordsIn } from '../../src/shared/i18n'
import { LANGUAGE_CODES, readLanguage } from '../../src/shared/i18n/languages'
import { shortTokens } from '../../src/shared/i18n/tokens'
import { DEFAULT_SETTINGS, parseSettings, toggleMeter } from '../../src/shared/settings/settings'
import { PALETTES, toneAt } from '../../src/shared/theme/colors'
import { countdown, duration, HOUR } from '../../src/shared/time'

const luminance = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map(i => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

test('digits read on every colour of a bar', () => {
  for (const { ground, ink } of Object.values(PALETTES).flatMap(palette => [0, 0.25, 0.4, 0.5, 0.75, 1].map(heat => toneAt(palette, heat))).flatMap(({ used, rest }) => [used, rest])) {
    const [light = 0, dark = 0] = [luminance(ground), luminance(ink)].sort((a, b) => b - a)
    expect((light + 0.05) / (dark + 0.05)).toBeGreaterThan(4.5)
  }
})

test('durations and tokens', () => {
  expect(countdown(30_000)).toBe('1m')
  expect(countdown(HOUR)).toBe('1h 0m')
  expect(countdown(76 * HOUR)).toBe('3d 4h')
  expect([0, 59_999, 60_000, HOUR + 5 * 60_000, 26 * HOUR].map(duration)).toEqual(['0m', '0m', '1m', '1h 5m', '26h 0m'])
  expect([999, 45_000, 999_600, 1_250_000].map(shortTokens)).toEqual(['999', '45k', '1M', '1.3M'])
})

test('seven languages, each with every word', () => {
  expect(LANGUAGE_CODES.length).toBe(7)
  for (const code of LANGUAGE_CODES) for (const word of Object.values(wordsIn(code))) expect(word.length).toBeGreaterThan(0)
  expect(readLanguage('Polski')).toBe('pl')
  expect(readLanguage('xx')).toBeUndefined()
})

test('damaged settings fall back, and one bar always stays', () => {
  expect(parseSettings('nonsense')).toEqual(DEFAULT_SETTINGS)
  expect(parseSettings({ language: 'pl', warnings: 'never', hidden: ['weekly', 'x'] })).toEqual({
    ...DEFAULT_SETTINGS, language: 'pl', hidden: ['weekly'],
  })
  expect(toggleMeter(['weekly'], 'weekly')).toEqual([])
  expect(toggleMeter(['weekly', 'session'], 'context')).toEqual(['weekly', 'session'])
  expect(toggleMeter(['weekly', 'session'], 'agents')).toEqual(['weekly', 'session', 'agents'])
  expect(parseSettings({ colors: 'blue', hasDetails: false })).toEqual({ ...DEFAULT_SETTINGS, colors: 'blue', hasDetails: false })
})
