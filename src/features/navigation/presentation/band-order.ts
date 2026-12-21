import type { On } from 'claude-code'

import { readSettings } from '../../../shared/settings/state'
import { placeRow } from '../domain/order'
import { noteBand } from '../../../shared/band'
import { PLUGIN } from '../../../shared/plugin'

/** Puts our row of the band where the person wants it among those of other plugins. */
export const registerBandOrder = (on: On): void => {
  on('ui.render', { component: 'AbovePromptList' }, async ($, e, next) => {
    const { rowsBelow } = await readSettings($)
    const rows = placeRow(e.props.rows, row => row.plugin === PLUGIN, rowsBelow)
    if (rows.some(row => row.plugin === PLUGIN)) noteBand(rows.map(row => row.plugin))

    return next({ ...e, props: { ...e.props, rows } })
  })
}
