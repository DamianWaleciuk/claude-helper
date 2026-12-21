import { expect, test } from 'claude-code/testing'

import { claudeSection } from '../../src/features/settings/presentation/claude-section'
import { labelOf, sectionsOf } from '../../src/features/settings/presentation/sections'
import { wordsIn } from '../../src/shared/i18n'
import { LANGUAGE_CODES } from '../../src/shared/i18n/languages'
import { DEFAULT_SETTINGS } from '../../src/shared/settings/settings'

const CLAUDE = {
  rows: [
    ...['autoCompact', 'idleCompaction', 'autoContinueAtUsageLimit', 'promptSuggestionEnabled', 'turnDuration', 'tips'].map(key => ({ key, value: true, options: [] })),
    { key: 'permissionMode', value: 'default', options: ['default', 'acceptEdits'] },
  ],
  compactWindow: null,
}
const AROUND = { hasModels: true, isInApp: true, band: ['music', 'session-helper'], plugin: 'session-helper' }

test('every tab, title and button of the settings is in sentence case, in every language', () => {
  for (const language of LANGUAGE_CODES) {
    const words = wordsIn(language)
    const settings = { ...DEFAULT_SETTINGS, language, stateAlert: 'all' as const }
    const sections = [...sectionsOf(settings, words, AROUND), claudeSection(CLAUDE, { window: 200_000, compactAt: 160_000 }, words)]
    for (const { title, rows } of sections) {
      expect([language, title]).toEqual([language, title.replace(/^\p{Ll}/u, '?')])
      for (const row of rows) {
        expect([language, row.title]).toEqual([language, row.title.replace(/^\p{Ll}/u, '?')])
        for (const one of row.choices.filter(({ isOwnName }) => isOwnName !== true)) {
          const label = labelOf('do', one).replace(/^[▲▼] /, '')
          expect([language, one.key, /^\p{Ll}/u.test(label)]).toEqual([language, one.key, false])
        }
      }
    }
  }
})

test('names of Claude Code stay as it writes them', () => {
  const [, , permissions] = claudeSection(CLAUDE, { window: 200_000, compactAt: null }, wordsIn('en')).rows
  expect(permissions?.choices.map(one => labelOf('do', one))).toEqual(['default', 'acceptEdits'])
})
