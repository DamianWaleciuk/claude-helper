import type { EngineInterface } from 'claude-code'

import { wordsIn } from './i18n'
import { syncSettings } from './settings/state'

/** The panes of the plugin, each drawn by its feature. */
export const PANES = { limits: 'usage', stats: 'stats', settings: 'settings' } as const
export type PaneName = keyof typeof PANES

const ROWS: Readonly<Record<PaneName, number>> = { limits: 2, stats: 24, settings: 32 }

/** Opens a pane; says whether it is drawn. `isAsked` is for one the person called for: it takes the keys. */
export async function openPane($: EngineInterface, name: PaneName, isAsked: boolean): Promise<boolean> {
  const title = wordsIn((await syncSettings($)).language)[name]
  const common = { id: PANES[name], title, rows: ROWS[name] }
  // The limits stay beside the work: the small form on the desktop app. The others are read and left.
  const { isPlaced } = await $.ui.open(
    name === 'limits'
      ? { ...common, placement: 'widget' }
      : { ...common, ...(isAsked ? { focus: true, closeOnEscape: true } : {}) },
  )

  return isPlaced
}

/** Titles the open panes anew, in the language chosen: opening an open pane does no more. */
export async function retitlePanes($: EngineInterface): Promise<void> {
  const open = await $.ui.panes()
  for (const name of Object.keys(PANES) as PaneName[])
    if (open.some(pane => pane.id === PANES[name])) await openPane($, name, false)
}

/** Opens a pane the person pressed for, or closes it where it is the one in front. */
export async function togglePane($: EngineInterface, name: PaneName): Promise<void> {
  const open = (await $.ui.panes()).find(pane => pane.id === PANES[name])
  if (open?.isShown) await $.ui.close({ id: PANES[name] })
  else await openPane($, name, true)
}

/** In VS Code the limits are only in the band above the prompt: a pane there has a cross that takes them away, and goes to the side of a wide window. */
export async function closeLimits($: EngineInterface): Promise<void> {
  if ((await $.ui.panes()).some(pane => pane.id === PANES.limits)) await $.ui.close({ id: PANES.limits })
}
