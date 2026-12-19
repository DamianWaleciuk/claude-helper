import type { On } from 'claude-code'

import { PANES } from '../../../shared/panes'
import { drawMeters } from './meters-row'
import { readView } from './read-view'
import { terminalLine } from './terminal-line'

export const registerUsageViews = (on: On): void => {
  // Terminal: a row under the prompt, below the person's own status line.
  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    const { list, look } = await readView($)
    const own = e.props.text
    const rows = own ? own.replace(/\n+$/, '').split('\n') : []
    if (list.length === 0 || rows.length + 1 > e.props.maxRows) return next(e)

    const text = [...rows, terminalLine(list, e.props.columns, look)].join('\n')

    return next({ ...e, props: { ...e.props, text } })
  })

  // Everywhere else: a panel of its own, for the transcript on screen.
  on('ui.render', { component: 'Pane', requestId: PANES.limits }, async ($, e) => {
    const { list, look, words } = await readView($, e.props.view.agentId)
    return drawMeters($.ui.resolve(e), {
      list,
      look,
      waiting: words.waiting,
      columns: e.props.bodyColumns,
      canStack: e.props.placement === 'widget' || e.props.placement === 'dock',
      surface: e.surface,
    })
  })
}
