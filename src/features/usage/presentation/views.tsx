import type { EngineInterface, On } from 'claude-code'

import { levelOf } from '../domain/usage'
import { readUsage } from '../infrastructure/state'
import { meters } from './meters'
import { terminalLine } from './terminal-line'

async function readMeters($: EngineInterface) {
  const { limits, context, now } = await readUsage($)

  return meters(limits, context, now)
}

export const registerUsageViews = (on: On): void => {
  // Terminal: a row under the prompt, below the person's own status line.
  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    const list = await readMeters($)
    const own = e.props.text
    const rows = own ? own.replace(/\n+$/, '').split('\n') : []
    if (list.length === 0 || rows.length + 1 > e.props.maxRows) return next(e)

    const text = [...rows, terminalLine(list, e.props.columns)].join('\n')

    return next({ ...e, props: { ...e.props, text } })
  })

  // Desktop, VS Code and mobile have no status line: the band over the prompt.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface === 'terminal' || e.props.hasSurvey) return next(e)
    const list = await readMeters($)
    if (list.length === 0) return next(e)

    const { Box, Text } = $.ui.resolve(e)

    return (
      <Box flexWrap="wrap" columnGap={3} alignItems="center">
        {list.map(m => (
          <Box gap={1} alignItems="center">
            <Text size="caption" weight="medium">{m.label}</Text>
            {m.percent !== null && (
              <Box width={8} height={0.3} backgroundColor="promptBorder">
                <Box
                  width={`${Math.min(100, Math.max(0, m.percent))}%`}
                  height={0.3}
                  backgroundColor={levelOf(m.percent)}
                />
              </Box>
            )}
            {m.percent !== null && (
              <Text size="caption" tabular color={levelOf(m.percent)}>{`${m.percent}%`}</Text>
            )}
            {m.detail !== '' && <Text size="caption" tabular dimColor>{m.detail}</Text>}
          </Box>
        ))}
      </Box>
    )
  })
}
