import type { Settings } from '../../../shared/settings/settings'
import { PALETTES } from '../../../shared/theme/colors'
import type { Palette } from '../../../shared/theme/colors'
import { BAR_MAX } from '../constants'

/** How the bars are drawn, as the person set it. */
export type Look = { maxCells: number; isShort: boolean; isRemaining: boolean; palette: Palette }

export const lookOf = ({ barWidth, labels, percentage, colors }: Settings): Look => ({
  maxCells: BAR_MAX[barWidth],
  isShort: labels === 'short',
  isRemaining: percentage === 'remaining',
  palette: PALETTES[colors],
})
