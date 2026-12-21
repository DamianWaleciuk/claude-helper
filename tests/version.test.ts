import { expect, test } from 'claude-code/testing'

import { releaseVersion, versionFromDescribe } from '../scripts/version'

test('each commit since the tag is a patch', () => {
  expect(versionFromDescribe('v0.2.0-0-gabc1234\n')).toBe('0.2.0')
  expect(versionFromDescribe('v0.2.0-3-gabc1234')).toBe('0.2.3')
  expect(versionFromDescribe('v0.2.1-3-gabc1234', 1)).toBe('0.2.5')
  expect(versionFromDescribe('')).toBeUndefined()
  expect(versionFromDescribe('v2-3-gabc1234')).toBeUndefined()
})

test('a release commit carries the version it is tagged with', () => {
  expect(releaseVersion(undefined)).toBeUndefined()
  expect(releaseVersion('')).toBeUndefined()
  expect(releaseVersion('1.0.0')).toBe('1.0.0')
  expect(releaseVersion('v1.2.0')).toBe('1.2.0')
  expect(() => releaseVersion('1.0')).toThrow()
})
