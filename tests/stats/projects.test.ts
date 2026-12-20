import { expect, test } from 'claude-code/testing'

import { addToProject, parseProjects, projectRows, projectsOfMonth } from '../../src/features/stats/domain/projects'
import type { Projects } from '../../src/features/stats/domain/projects'
import { nameOf } from '../../src/shared/project'

const day = (n: number) => new Date(Date.UTC(2026, 0, n)).toISOString().slice(0, 10)
const p = { key: '/work/a', name: 'a' }

// Review Focus (1): outside a repository on Windows the name is the last part, and a trailing slash leaves none empty.
test('the name of a path, whichever slash it has', () => {
  expect(nameOf('C:\\work\\my app')).toBe('my app')
  expect(nameOf('C:\\work\\my app\\')).toBe('my app')
  expect(nameOf('/home/a/repo/')).toBe('repo')
  expect(nameOf('repo')).toBe('repo')
})

test('a project adds up on its day, and a later name replaces an older one', () => {
  let projects = addToProject({}, p, '2026-12-20', { usd: 2 })
  projects = addToProject(projects, { ...p, name: 'renamed' }, '2026-12-20', { usd: 3 })
  expect(projects[p.key]?.days['2026-12-20']?.usd).toBe(5)
  expect(projects[p.key]?.name).toBe('renamed')
})

test('seventy days leave 62 apart and the rest as months', () => {
  let projects: Projects = {}
  for (let n = 1; n <= 70; n += 1) projects = addToProject(projects, p, day(n), { usd: 1 })
  const days = projects[p.key]?.days ?? {}
  expect(Object.keys(days).filter(key => key.length > 7).length).toBe(62)
  // Days 1 to 8 are of January and nothing is lost of them.
  expect(days['2026-01']?.usd).toBe(8)
  expect(Object.values(days).reduce((sum, t) => sum + t.usd, 0)).toBe(70)
})

test('a project idle for 13 months is forgotten, one idle for 11 stays', () => {
  let projects = addToProject({}, { key: 'old', name: 'old' }, '2025-11-15', { usd: 1 })
  projects = addToProject(projects, { key: 'mid', name: 'mid' }, '2026-01-15', { usd: 1 })
  projects = addToProject(projects, p, '2026-12-20', { usd: 1 })
  expect(Object.keys(projects).sort()).toEqual(['/work/a', 'mid'])
})

test('rows: the five heaviest of the 30 days, the rest summed, shares to a hundred', () => {
  let projects: Projects = {}
  for (let n = 1; n <= 7; n += 1) projects = addToProject(projects, { key: `k${n}`, name: `p${n}` }, '2026-12-20', { usd: n })
  const { rows, rest } = projectRows(projects, '2026-12-20')
  expect(rows.map(r => r.name)).toEqual(['p7', 'p6', 'p5', 'p4', 'p3'])
  expect(rest).toMatchObject({ today: 3, week: 3, month: 3 })
  expect(Math.round(rows.reduce((s, r) => s + r.share, 0) + (rest?.share ?? 0))).toBe(100)
  expect(projectRows({ a: { name: 'a', days: {} } }, '2026-12-20').rest).toBeNull()
})

test('with no cost at all every share is 0', () => {
  const projects = addToProject({}, p, '2026-12-20', { input: 5 })
  const { rows } = projectRows(projects, '2026-12-20')
  expect(rows.map(r => r.share)).toEqual([0])
})

test('the projects of a month, by cost', () => {
  let projects = addToProject({}, p, '2026-12-20', { usd: 3 })
  projects = addToProject(projects, { key: 'b', name: 'b' }, '2026-12-01', { usd: 1 })
  projects = addToProject(projects, { key: 'c', name: 'c' }, '2026-11-01', { usd: 9 })
  const { rows, rest } = projectsOfMonth(projects, '2026-12')
  expect(rows).toEqual([{ name: 'a', usd: 3, share: 75 }, { name: 'b', usd: 1, share: 25 }])
  expect(rest).toBeNull()
})

// Review Focus (3): what an older version left, or damage, reads as nothing.
test('what was saved, less what is damaged', () => {
  for (const bad of [null, [], { a: 1 }, { a: { name: 5, days: {} } }, 'x', { a: { name: 'n', days: 3 } }]) expect(parseProjects(bad)).toEqual({})
  const good = { a: { name: 'a', days: { '2026-12-20': { input: 1, output: 1, cache: 1, usd: 2 }, bad: { input: 'x' } } } }
  expect(parseProjects(good)).toEqual({
    a: { name: 'a', days: { '2026-12-20': { input: 1, output: 1, cache: 1, saved: 0, usd: 2, mainUsd: 0, agentsUsd: 0, rebuilt: 0 } } },
  })
})
