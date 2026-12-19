import type { Elements, RenderElement, RenderSurface } from 'claude-code'

import { textWidth } from '../../../shared/text-width'
import { FAINT } from '../../../shared/theme/colors'

type Parts = Pick<Elements['terminal'], 'Text'> & Partial<Pick<Elements['vscode'], 'Svg'>>

const FONT = 10
const HEIGHT = 13
/** Wide enough for any digit of the font. */
const CELL = 6.5

const escaped = (text: string) => text.replace(/[&<>]/g, sign => `&#${sign.charCodeAt(0)};`)

/** Faint text a size smaller. VS Code draws every Text in one size, so there it is a picture. */
export function smallText({ Text, Svg }: Parts, surface: RenderSurface, text: string): RenderElement {
  if (surface !== 'vscode' || Svg === undefined)
    return <Text tabular dimColor size="caption" wrap="truncate-end">{text}</Text>
  const width = Math.ceil(textWidth(text) * CELL)
  const source =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${HEIGHT}" viewBox="0 0 ${width} ${HEIGHT}">` +
    `<text x="${width / 2}" y="${FONT}" text-anchor="middle" font-family="system-ui, 'Segoe UI', sans-serif" font-size="${FONT}" fill="${FAINT}">${escaped(text)}</text></svg>`

  return <Svg source={source} alt={text} width={width} height={HEIGHT} />
}
