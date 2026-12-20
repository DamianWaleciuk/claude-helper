import type { Elements, RenderElement } from 'claude-code'

import type { Words } from '../../../shared/i18n'
import type { Language } from '../../../shared/i18n/languages'
import { textWidth } from '../../../shared/text-width'
import type { Palette } from '../../../shared/theme/colors'
import { hasDaysOf, monthGrid } from '../domain/rhythm'
import type { Days } from '../domain/tokens'
import { calendarOf, calendarPicture, calendarShades } from './calendar'
import { weekdayNames } from './rhythm'
import { monthName } from './table'

type Parts = Pick<Elements['terminal'], 'Box' | 'Text'> & Partial<Pick<Elements['vscode'], 'Svg'>>

/** The month as a calendar, each day in the shade of its cost; a line in its place for a month whose days are summed up already. */
export function drawCalendar({ Box, Text, Svg }: Parts, isTerminal: boolean, month: string, days: Days, palette: Palette, language: Language, words: Words): RenderElement {
  if (!hasDaysOf(days, month)) return <Text dimColor>{words.noDays}</Text>
  const weeks = calendarOf(monthGrid(month), days)
  if (!isTerminal && Svg !== undefined) return <Svg {...calendarPicture(weeks, palette, language)} alt={monthName(month, language)} />

  const shades = calendarShades(palette)
  const names = weekdayNames(language)
  const cells = Math.max(...names.map(textWidth))
  const fitted = (text: string) => `${text}${' '.repeat(Math.max(0, cells - textWidth(text)))}`
  return (
    <Box flexDirection="column" flexShrink={0}>
      <Text dimColor>{names.map(fitted).join(' ')}</Text>
      {weeks.map(week => (
        <Box flexWrap="nowrap" columnGap={1}>
          {week.map(day => {
            const shade = day && shades[day.level]
            return day && shade
              ? <Text color={shade.ink} backgroundColor={shade.ground}>{String(day.number).padStart(cells)}</Text>
              : <Text>{' '.repeat(cells)}</Text>
          })}
        </Box>
      ))}
    </Box>
  )
}
