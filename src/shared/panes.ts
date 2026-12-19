import type { EngineInterface } from 'claude-code'

import { wordsIn } from './i18n'
import type { Settings } from './settings/settings'
import { syncSettings } from './settings/state'

/** The panes of the plugin, each drawn by its feature. */
export const PANES = { limits: 'usage', stats: 'stats', settings: 'settings' } as const
export type PaneName = keyof typeof PANES

const ROWS: Readonly<Record<PaneName, number>> = { limits: 2, stats: 14, settings: 32 }

/** Opens a pane; says whether it is drawn. `isAsked` is for one the person called for: it takes the keys. */
export async function openPane($: EngineInterface, name: PaneName, isAsked: boolean): Promise<boolean> {
  const title = wordsIn((await syncSettings($)).language)[name]
  const common = { id: PANES[name], title, rows: ROWS[name] }
  // The limits stay beside the work: the small form on the desktop app. The others are read and left.
  const { isPlaced } = await $.ui.open(
    name === 'limits'
      ? { ...common, placement: 'widget' }
      : // A tab that is always there must not go with an Escape meant for something else.
        { ...common, ...(isAsked ? { focus: true, closeOnEscape: true } : {}) },
  )

  return isPlaced
}

/** Titles the open panes anew, in the language chosen: opening an open pane does no more. */
export async function retitlePanes($: EngineInterface): Promise<void> {
  const open = await $.ui.panes()
  for (const name of Object.keys(PANES) as PaneName[])
    if (open.some(pane => pane.id === PANES[name])) await openPane($, name, false)
}

/** Once a session: one start and one joining client may both ask, and a tab the person closed stays closed. */
let haveTabsOpened = false

/** Opens all panes as tabs, with the limits in front. */
export async function openTabs($: EngineInterface): Promise<void> {
  if (haveTabsOpened) return
  haveTabsOpened = true
  await openPane($, 'stats', false)
  await openPane($, 'settings', false)
  await openPane($, 'limits', false)
  const limits = (await $.ui.panes()).find(pane => pane.id === PANES.limits)
  if (limits === undefined || limits.isShown || !limits.isPlaced) return
  // Which of several is in front is the app's to say: alone for a moment, the limits are.
  await $.ui.close({ id: PANES.stats })
  await $.ui.close({ id: PANES.settings })
  await openPane($, 'stats', false)
  await openPane($, 'settings', false)
}

/** Opens a pane the person pressed for, or closes it where it is the one in front. */
export async function togglePane($: EngineInterface, name: PaneName): Promise<void> {
  const open = (await $.ui.panes()).find(pane => pane.id === PANES[name])
  if (open?.isShown) await $.ui.close({ id: PANES[name] })
  else await openPane($, name, true)
}

/** Where the limits stand in VS Code: as a tab, or only in the band above the prompt, which draws itself. */
export async function placeLimits($: EngineInterface, place: Settings['place']): Promise<void> {
  if (place === 'tab') await openPane($, 'limits', false)
  else if ((await $.ui.panes()).some(pane => pane.id === PANES.limits)) await $.ui.close({ id: PANES.limits })
}
