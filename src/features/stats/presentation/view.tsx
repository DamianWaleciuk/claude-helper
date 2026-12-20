import type { On, RenderChildren } from 'claude-code'

import { drawCard, drawColumns, insideOf } from '../../../shared/card'
import { wordsIn } from '../../../shared/i18n'
import { PANES } from '../../../shared/panes'
import { readSettings } from '../../../shared/settings/state'
import { dayOf } from '../../../shared/time'
import { AGENTS_SHOWN, paceOf, readUsage, SESSION_LIMIT, WEEKLY_LIMIT } from '../../usage/api'
import { adviceOf } from '../domain/advice'
import { projectRows, projectsOfMonth } from '../domain/projects'
import { monthOf, monthsUntil, sumOfMonth } from '../domain/tokens'
import { readProjects, readSpending, readTokens } from '../infrastructure/engine'
import { chooseMonth, readMonth } from '../infrastructure/month'
import { adviceText } from './advice'
import { amountLine, compactLine, paceLine } from './lines'
import { agentsLine, spendingTable } from './spending'
import { costTable, isFitting, monthName, monthProjectsTable, monthTable, projectsTable, savedTable, sumOfLast, usedTable } from './table'
import { drawTable } from './table-view'

export const registerStatsView = (on: On): void => {
  on('ui.render', { component: 'Pane', requestId: PANES.stats }, async ($, e) => {
    const { language, isTrimming, hasProjects, hasAdvice } = await readSettings($)
    const words = wordsIn(language)
    const { context, limits, agents, plan, models, now } = await readUsage($)
    const { session, days } = await readTokens($)
    const { spending, usd } = await readSpending($)
    const parts = $.ui.resolve(e)
    const { Box, Button, Text } = parts
    const isTerminal = e.surface === 'terminal'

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

    const months = monthsUntil(days, monthOf(dayOf(now)))
    const chosen = await readMonth($)
    const at = chosen !== null && months.includes(chosen) ? months.indexOf(chosen) : months.length - 1
    const month = months[at] ?? ''
    /** A step to another month; with none there it stays, dim, so that nothing moves. */
    const step = (key: string, sign: string, to: string | undefined) => (
      <Button key={key} plain label={sign} dimColor={to === undefined} onPress={() => (to === undefined ? undefined : chooseMonth($, to))} />
    )

    const used = usedTable(session, days, now, words)
    const saved = savedTable(session, days, now, words)
    const inMonth = monthTable(sumOfMonth(days, month), at > 0 ? sumOfMonth(days, months[at - 1] ?? '') : null, words)
    const costs = costTable(usd, days, now, words)
    const projects = hasProjects ? await readProjects($) : null
    const byProject = projects && projectsTable(projectRows(projects, dayOf(now)), words)
    const byProjectInMonth = projects && monthProjectsTable(projectsOfMonth(projects, month), words)
    /** A table with no row has no widths; it is left out. */
    const tables = [byProject, byProjectInMonth].map(table => (table && table.rows.length > 0 ? table : null))
    // Two columns wherever every table still is one in them, in the language chosen.
    const half = insideOf(e.props.bodyColumns, isTerminal, true)
    const isWide = [used, saved, inMonth, costs, ...tables.flatMap(table => (table ? [table] : []))].every(table => isFitting(table, half))
    const inside = isWide ? half : insideOf(e.props.bodyColumns, isTerminal, false)
    const lines = (content: RenderChildren) => <Box flexDirection="column">{content}</Box>

    const byAgents = agentsLine([
      { label: words.today, tokens: sumOfLast(days, now, 1) },
      { label: words.lastDays, tokens: sumOfLast(days, now, 7) },
      { label: words.lastMonth, tokens: sumOfLast(days, now, 30) },
    ], words)
    const left = [
      drawCard(parts, isTerminal, words.usedTokens, drawTable(parts, used, inside)),
      ...(usd !== null && (usd > spending.before || byAgents !== null)
        ? [drawCard(parts, isTerminal, words.spending, [
            drawTable(parts, spendingTable(spending, usd, AGENTS_SHOWN, inside, words), inside),
            byAgents !== null && <Text tabular>{byAgents}</Text>,
            <Text dimColor>{words.spendingNote}</Text>,
          ])]
        : []),
      ...(context
        ? [drawCard(parts, isTerminal, words.context, lines([
            <Text tabular>{`${amountLine(context)} · ${compactLine(context, words)}`}</Text>,
            ...active.map(agent => <Text dimColor wrap="truncate-end">{`${amountLine(agent.context)} · ${agent.name}`}</Text>),
          ]))]
        : []),
      ...(paces.length > 0
        ? [drawCard(parts, isTerminal, words.pace, lines(paces.map(({ label, text, isWarning }) => (
            <Text tabular {...(isWarning ? { color: 'error' } : {})}>{`${label}: ${text}`}</Text>
          ))))]
        : []),
      ...(tables[0] ? [drawCard(parts, isTerminal, words.projectsTable, drawTable(parts, tables[0], inside))] : []),
    ]
    const right = [
      drawCard(parts, isTerminal, words.savedTokens, [
        drawTable(parts, saved, inside),
        <Text dimColor>{isTrimming ? words.savedNote : words.savingOff}</Text>,
      ]),
      drawCard(
        parts,
        isTerminal,
        <Box flexWrap="nowrap" columnGap={2}>
          {step('month-before', '◀', months[at - 1])}
          <Text bold>{monthName(month, language)}</Text>
          {step('month-after', '▶', months[at + 1])}
        </Box>,
        drawTable(parts, inMonth, inside),
      ),
      drawCard(parts, isTerminal, words.planAndCost, [
        plan !== null && <Text>{`${words.plan}: ${plan.charAt(0).toUpperCase()}${plan.slice(1)}`}</Text>,
        drawTable(parts, costs, inside),
        <Text dimColor>{words.costNote}</Text>,
      ]),
      ...(tables[1] ? [drawCard(parts, isTerminal, `${words.projectsTable} · ${monthName(month, language)}`, drawTable(parts, tables[1], inside))] : []),
    ]

    // Projects are always counted, so the advice has them even where the table is off.
    const advice = hasAdvice ? adviceOf(days, projects ?? (await readProjects($)), dayOf(now), isTrimming) : null
    const columns = drawColumns(parts, isWide, left, right)
    return advice === null ? columns : (
      <Box flexDirection="column" rowGap={1}>
        <Text bold>{`${words.thisWeek}: ${adviceText(advice, words)}`}</Text>
        {columns}
      </Box>
    )
  })
}
