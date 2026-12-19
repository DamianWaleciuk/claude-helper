import type { Elements, RenderElement } from 'claude-code'

import { widthsOf } from './table'
import type { Table } from './table'

/** A table, or where it has no room a line for each row, with the names in it. */
export function drawTable({ Box, Text }: Pick<Elements['terminal'], 'Box' | 'Text'>, { heads, rows }: Table, columns: number): RenderElement {
  const widths = widthsOf(rows.map(({ label }) => label), heads, columns)
  if (widths === null)
    return (
      <Box flexDirection="column">
        {rows.map(({ label, cells }) => <Text tabular>{`${label}: ${cells.map((cell, i) => `${heads[i]}\u00a0${cell}`).join(' · ')}`}</Text>)}
      </Box>
    )

  const row = (label: string, cells: readonly string[], isHead: boolean) => (
    <Box flexWrap="nowrap">
      <Box width={widths.name} flexShrink={0}><Text dimColor>{label}</Text></Box>
      {cells.map(cell => (
        <Box width={widths.count} flexShrink={0}><Text tabular dimColor={isHead}>{cell}</Text></Box>
      ))}
    </Box>
  )
  return <Box flexDirection="column">{row('', heads, true)}{rows.map(({ label, cells }) => row(label, cells, false))}</Box>
}
