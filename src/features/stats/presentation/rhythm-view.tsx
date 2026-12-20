import type { Elements, RenderChildren, RenderElement } from 'claude-code'

import { drawCard } from '../../../shared/card'
import type { Words } from '../../../shared/i18n'
import type { Language } from '../../../shared/i18n/languages'
import { toneAt } from '../../../shared/theme/colors'
import type { Palette } from '../../../shared/theme/colors'
import { weekendShare } from '../domain/rhythm'
import { busiestDayText, busiestHoursText, columnRows, columnsPicture, hourColumns, labelRow, percentText, weekdayColumns, widthOf } from './rhythm'
import type { Columns } from './rhythm'

type Parts = Pick<Elements['terminal'], 'Box' | 'Text'> & Partial<Pick<Elements['vscode'], 'Svg'>>

export type Rhythm = {
  /** The cost of each day of the week, Monday first. */
  weekdays: readonly number[]
  /** The cost of each hour of the day. */
  hours: readonly number[]
  /** What is told where hours are missing: that they are counted from a day on; null with all of them there. */
  note: string | null
  palette: Palette
  language: Language
}

/** The rows of a chart in the terminal. */
const ROWS = 3
const GAP = 2
/** About the pixels of a character in the apps. */
const CELL = 7
/** What is told of days with nothing counted. */
const NONE = '–'

/** The days of the week and the hours of the day by their cost, under a title that steps from week to week. */
export function drawRhythm(parts: Parts, isTerminal: boolean, inside: number, title: RenderChildren, { weekdays, hours, note, palette, language }: Rhythm, words: Words): RenderElement {
  const { Box, Text, Svg } = parts
  const day = busiestDayText(weekdays, language)
  const stretch = busiestHoursText(hours)
  const weekend = weekendShare(weekdays)
  const { used, rest } = toneAt(palette, 0)
  const isPicture = !isTerminal && Svg !== undefined

  const chart = (columns: Columns, alt: string) => {
    if (isPicture) return <Svg {...columnsPicture(columns, palette)} alt={alt} />
    return (
      <Box flexDirection="column" flexShrink={0}>
        {columnRows(columns, ROWS).map(row => <Text color={used.ground} backgroundColor={rest.ground}>{row}</Text>)}
        <Text dimColor>{labelRow(columns)}</Text>
      </Box>
    )
  }
  const widthIn = (columns: Columns) => (isPicture ? Math.ceil(columnsPicture(columns, palette).width / CELL) : widthOf(columns))

  // A week with nothing in it keeps its empty columns, so that the card stays as it is from week to week.
  const byDay = weekdayColumns(weekdays, language)
  const byHour = stretch === null ? null : hourColumns(hours)
  const isInRow = byHour !== null && widthIn(byDay) + GAP + widthIn(byHour) <= inside
  const told = [day, stretch, weekend === null ? null : `${words.weekend} ${percentText(weekend)}`].filter(part => part !== null)

  return drawCard(parts, isTerminal, title, [
    <Box flexDirection={isInRow ? 'row' : 'column'} flexWrap="nowrap" columnGap={GAP} rowGap={isTerminal ? 0 : 0.5} alignItems="flex-start">
      {chart(byDay, day ?? NONE)}
      {byHour !== null && stretch !== null && chart(byHour, stretch)}
    </Box>,
    <Text tabular>{`${words.most}: ${told.length > 0 ? told.join(' · ') : NONE}`}</Text>,
    note !== null && <Text dimColor>{note}</Text>,
  ])
}
