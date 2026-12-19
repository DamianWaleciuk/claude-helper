import type { On } from 'claude-code'

import { wordsIn } from '../../../shared/i18n'
import { shortTokens } from '../../../shared/i18n/tokens'
import { PANES } from '../../../shared/panes'
import { readSettings } from '../../../shared/settings/state'
import { DAY, dayOf } from '../../../shared/time'
import { AGENTS_SHOWN, paceOf, readUsage, SESSION_LIMIT, WEEKLY_LIMIT } from '../../usage/api'
import { NO_TOKENS, sumSince } from '../domain/tokens'
import { readTokens } from '../infrastructure/engine'
import { amountLine, compactLine, paceLine } from './lines'

const NAME_WIDTH = 16
const COUNT_WIDTH = 12

export const registerStatsView = (on: On): void => {
  on('ui.render', { component: 'Pane', requestId: PANES.stats }, async ($, e) => {
    const words = wordsIn((await readSettings($)).language)
    const { context, limits, agents, plan, models, now } = await readUsage($)
    const { session, days } = await readTokens($)
    const { cost } = await $.session.usage()
    const { Box, Text } = $.ui.resolve(e)

    const active = agents.filter(agent => agent.isActive).slice(0, AGENTS_SHOWN)
    const windows = [
      { label: words.session, length: SESSION_LIMIT.length, window: limits?.windows.find(one => one.kind === SESSION_LIMIT.kind) },
      { label: words.weekly, length: WEEKLY_LIMIT.length, window: limits?.windows.find(one => one.kind === WEEKLY_LIMIT.kind) },
      ...models.map(one => ({ label: one.label, length: WEEKLY_LIMIT.length, window: { ...one, kind: WEEKLY_LIMIT.kind } })),
    ]
    const paces = windows.flatMap(({ label, length, window }) => {
      const pace = window ? paceOf(window, length, now) : null
      return pace ? [{ label, text: paceLine(pace, now, words), isWarning: pace.kind === 'runsOut' }] : []
    })
    const counts = [
      { label: words.thisSession, tokens: session },
      { label: words.today, tokens: days[dayOf(now)] ?? NO_TOKENS },
      { label: words.lastDays, tokens: sumSince(days, dayOf(now - 6 * DAY)) },
    ]
    const row = (label: string, cells: string[], isHead: boolean) => (
      <Box flexWrap="nowrap">
        <Box width={NAME_WIDTH} flexShrink={0}><Text bold={isHead}>{label}</Text></Box>
        {cells.map(cell => (
          <Box width={COUNT_WIDTH} flexShrink={0}><Text tabular dimColor={isHead}>{cell}</Text></Box>
        ))}
      </Box>
    )

    return (
      <Box flexDirection="column" rowGap={1}>
        {context && (
          <Box flexDirection="column">
            <Text bold>{words.context}</Text>
            <Text tabular>{`${amountLine(context)} · ${compactLine(context, words)}`}</Text>
            {active.map(agent => <Text dimColor wrap="truncate-end">{`${amountLine(agent.context)} · ${agent.name}`}</Text>)}
          </Box>
        )}
        {paces.length > 0 && (
          <Box flexDirection="column">
            <Text bold>{words.pace}</Text>
            {paces.map(({ label, text, isWarning }) => (
              <Text tabular {...(isWarning ? { color: 'error' } : {})}>{`${label}: ${text}`}</Text>
            ))}
          </Box>
        )}
        <Box flexDirection="column">
          {row(words.tokens, [words.input, words.output, words.cache], true)}
          {counts.map(({ label, tokens }) =>
            row(label, [tokens.input, tokens.output, tokens.cache].map(shortTokens), false),
          )}
        </Box>
        {plan !== null && <Text>{`${words.plan}: ${plan.charAt(0).toUpperCase()}${plan.slice(1)}`}</Text>}
        {cost && <Text tabular>{`${words.cost}: ≈ $${cost.usd.toFixed(2)} (${words.costNote})`}</Text>}
      </Box>
    )
  })
}
