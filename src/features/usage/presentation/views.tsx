import type { On } from 'claude-code'

import { PANES, togglePane } from '../../../shared/panes'
import type { PaneName } from '../../../shared/panes'
import { RULE } from '../../../shared/theme/colors'
import { PLUGIN, readBand } from '../../navigation/api'
import { drawMeters } from './meters-row'
import { readView } from './read-view'
import { terminalLine } from './terminal-line'

/** What opens the other panes from the band, at its right end. */
const ICONS = [{ name: 'stats', sign: '📊' }, { name: 'settings', sign: '⚙️' }] as const satisfies readonly { name: PaneName; sign: string }[]
const ICON_WIDTH = 3
const ICONS_WIDTH = ICONS.length * (ICON_WIDTH + 1) - 1
/** From the bars to the icons, as wide as between the bars; more where those are spread. */
const ICONS_GAP = { usual: 2, spread: 3 }
/** The line to the plugins above and below, and the air on its sides, in lines of text. */
const RULE_HEIGHT = 0.06
const RULE_GAP = 0.5
/** Where the editor does not tell its width yet. */
const USUAL_COLUMNS = 80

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

  // The apps: a row of the band above the prompt, which it shares with other plugins.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface === 'terminal' || e.props.hasSurvey) return next(e)

    const { list, look, words } = await readView($, e.props.view.agentId)
    const parts = $.ui.resolve(e)
    const { Box, Button, Markdown, Text } = parts
    // Its letters are narrower than the cells they are counted in, and all that was left stood at the end.
    const isSpread = e.surface === 'desktop'
    const gap = isSpread ? ICONS_GAP.spread : ICONS_GAP.usual
    const bars = drawMeters(parts, {
      list,
      look,
      waiting: words.waiting,
      columns: (e.props.bodyColumns || USUAL_COLUMNS) - ICONS_WIDTH - gap,
      canStack: false,
      isSpread,
      surface: e.surface,
    })

    const band = await readBand($)
    const at = band.indexOf(PLUGIN)
    const rule = <Box width="100%" height={RULE_HEIGHT} flexShrink={0} backgroundColor={RULE} />
    const row = (
      <Box flexWrap="nowrap" justifyContent="space-between" alignItems="flex-start" columnGap={gap}>
        {bars}
        <Box flexWrap="nowrap" flexShrink={0} columnGap={1}>
          {ICONS.map(({ name, sign }) => (
            <Box width={ICON_WIDTH} flexShrink={0}>
              {e.surface === 'vscode'
                // A link: a button of one sign gets a frame there.
                ? <Markdown key={`open-${name}`} text={`[${sign}](https://${name}.invalid)`} onLinkPress={() => togglePane($, name)} />
                // A card: the desktop app frames a button of words alone, and cuts it in a box this narrow.
                : <Button key={`open-${name}`} plain label={words[name]} onPress={() => togglePane($, name)}><Box><Text>{sign}</Text></Box></Button>}
            </Box>
          ))}
        </Box>
      </Box>
    )

    // An app puts all plugins in one frame: a line and some air keep them apart.
    return (
      <Box flexDirection="column" rowGap={RULE_GAP} paddingTop={at > 0 ? RULE_GAP : 0}>
        {at > 0 && rule}
        {row}
        {at >= 0 && at < band.length - 1 && rule}
      </Box>
    )
  })

  // `/limits` in the terminal: a panel of its own, for the transcript on screen.
  on('ui.render', { component: 'Pane', requestId: PANES.limits }, async ($, e) => {
    const { list, look, words } = await readView($, e.props.view.agentId)
    return drawMeters($.ui.resolve(e), {
      list,
      look,
      waiting: words.waiting,
      columns: e.props.bodyColumns,
      canStack: e.props.placement === 'dock',
      surface: e.surface,
    })
  })
}
