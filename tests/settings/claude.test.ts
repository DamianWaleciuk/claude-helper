import { expect, test } from 'claude-code/testing'

import { compactWindows } from '../../src/features/settings/domain/claude'

test('the compaction window goes by tenths of the context, none under what Claude Code takes', () => {
  expect(compactWindows(1_000_000, null).map(size => size / 1000)).toEqual([100, 200, 300, 400, 500, 600, 700, 800, 900, 1000])
  expect(compactWindows(200_000, null).map(size => size / 1000)).toEqual([100, 120, 140, 160, 180, 200])
  // One set by hand stays in sight.
  expect(compactWindows(200_000, 150_000)).toContain(150_000)
  expect(compactWindows(0, null)).toEqual([])
})
