import type { EngineInterface } from 'claude-code'

import { PANES } from '../../shared/panes'
import { refreshContext as refresh } from './infrastructure/state'

/** What other features may use of this one: the breakdown read anew, for the pane about to open. */
export async function refreshContext($: EngineInterface): Promise<void> {
  await refresh($)
}

/** After a turn: the pane shows the new figures; with it closed nothing is asked. Only the main loop fills the window. */
export async function contextTurned($: EngineInterface, e: { agentId?: string }): Promise<void> {
  if (e.agentId !== undefined) return
  if ((await $.ui.panes()).some(pane => pane.id === PANES.context)) await refresh($)
}
