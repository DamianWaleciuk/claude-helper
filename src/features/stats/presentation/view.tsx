import type { On, RenderChildren } from 'claude-code'

import { drawCard, drawColumns, insideOf } from '../../../shared/card'
import { wordsIn } from '../../../shared/i18n'
import { PANES } from '../../../shared/panes'
import { readSettings } from '../../../shared/settings/state'
import { PALETTES } from '../../../shared/theme/colors'
import { dayOf } from '../../../shared/time'
import { AGENTS_SHOWN, paceOf, readUsage, SESSION_LIMIT, WEEKLY_LIMIT } from '../../usage/api'
import { MONTH_DAYS, RHYTHM_WEEKS, WEEK_DAYS } from '../constants'
import { adviceOf } from '../domain/advice'
import { projectRows, projectsOfMonth } from '../domain/projects'
import { byHour, byWeekday, firstDay, weeksUntil } from '../domain/rhythm'
import { monthOf, monthsUntil, sumOfLast, sumOfMonth } from '../domain/tokens'
import { readHours, readProjects, readSpending, readTokens } from '../infrastructure/engine'
import { chooseMonth, readMonth } from '../infrastructure/month'
import { chooseWeek, readWeek } from '../infrastructure/week'
import { adviceText } from './advice'
import { drawCalendar } from './calendar-view'
import { amountLine, compactLine, paceLine } from './lines'
import { dayText, rangeText } from './rhythm'
import { drawRhythm } from './rhythm-view'
import { agentsLine, spendingTable } from './spending'
import { costTable, isFitting, monthName, monthProjectsTable, monthTable, projectsTable, savedTable, usedTable } from './table'
import { drawTable } from './table-view'

export const registerStatsView = (on: On): void => {
  on('ui.render', { component: 'Pane', requestId: PANES.stats }, async ($, e) => {
    const { language, isTrimming, hasProjects, hasAdvice, hasRhythm, colors } = await readSettings($)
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
    /** A step to another month or week; with none there it stays, dim, so that nothing moves. */
    const step = (key: string, sign: string, go: (() => Promise<void>) | undefined) => (
      <Button key={key} plain label={sign} dimColor={go === undefined} onPress={() => go?.()} />
    )
    const toMonth = (to: string | undefined) => (to === undefined ? undefined : () => chooseMonth($, to))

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

    /** The busy times: all the weeks together, which is where it opens, and a step back each of them alone. */
    async function rhythmCard() {
      const weeks = weeksUntil(dayOf(now), RHYTHM_WEEKS)
      if (!byWeekday(days, weeks.flat()).some(cost => cost > 0)) return null
      const chosenWeek = await readWeek($)
      const found = weeks.findIndex(week => week[0] === chosenWeek)
      const weekAt = found < 0 ? weeks.length : found
      const shown = weeks[weekAt] ?? weeks.flat()
      const [first = '', last = ''] = [shown[0], shown.at(-1)]
      const hours = await readHours($)
      const since = firstDay(hours)
      const note = since === null ? words.hoursFromToday : since > first ? `${words.hoursSince} ${dayText(since, language)}` : null
      const before = weeks[weekAt - 1]?.[0]
      const title = (
        <Box flexWrap="nowrap" columnGap={2}>
          <Text bold>{words.busyTimes}</Text>
          {step('week-before', '◀', before === undefined ? undefined : () => chooseWeek($, before))}
          <Text bold>{weekAt === weeks.length ? words.eightWeeks : rangeText(first, last, language)}</Text>
          {step('week-after', '▶', weekAt === weeks.length ? undefined : () => chooseWeek($, weeks[weekAt + 1]?.[0] ?? null))}
        </Box>
      )
      return drawRhythm(parts, isTerminal, inside, title, { weekdays: byWeekday(days, shown), hours: byHour(hours, shown), note, palette: PALETTES[colors], language }, words)
    }

    const rhythm = hasRhythm ? await rhythmCard() : null

    const byAgents = agentsLine([
      { label: words.today, tokens: sumOfLast(days, dayOf(now), 1) },
      { label: words.lastDays, tokens: sumOfLast(days, dayOf(now), WEEK_DAYS) },
      { label: words.lastMonth, tokens: sumOfLast(days, dayOf(now), MONTH_DAYS) },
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
      // First, where two columns stand: the charts are what the eye goes to.
      ...(rhythm ? [rhythm] : []),
      drawCard(parts, isTerminal, words.savedTokens, [
        drawTable(parts, saved, inside),
        <Text dimColor>{isTrimming ? words.savedNote : words.savingOff}</Text>,
      ]),
      drawCard(
        parts,
        isTerminal,
        <Box flexWrap="nowrap" columnGap={2}>
          {step('month-before', '◀', toMonth(months[at - 1]))}
          <Text bold>{monthName(month, language)}</Text>
          {step('month-after', '▶', toMonth(months[at + 1]))}
        </Box>,
        [drawTable(parts, inMonth, inside), hasRhythm && drawCalendar(parts, isTerminal, month, days, PALETTES[colors], language, words)],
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
