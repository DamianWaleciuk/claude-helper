/** Turns what the plugin draws into HTML. In the apps with the rules of VS Code (read in the extension 2.1.353): sizes in `ch` and `lh`, rows that wrap. */
import type { Node } from './host'
import { CHAR, POINTER, THEME } from './style'

export const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;')

const WIDTHS = ['width', 'columnGap'] as const
const HEIGHTS = ['height', 'minHeight', 'rowGap'] as const
const SAME = ['flexDirection', 'flexGrow', 'flexShrink', 'alignItems', 'justifyContent', 'overflow'] as const
const SPACES: Readonly<Record<string, string>> = { xs: '4px', sm: '8px' }
const dashed = (name: string) => name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)
const colourOf = (colour: unknown) => THEME[String(colour)] ?? String(colour)

/** The mouse pointer at what it presses, with a ring while it does. */
export type Pointer = { key: string; isPressing: boolean }
const drawPointer = ({ isPressing }: Pointer) =>
  `<svg class="pointer">${isPressing ? `<circle class="press" r="${POINTER.ring}"/>` : ''}<path d="${POINTER.shape}"/></svg>`

/** A tree for the apps. */
export function drawApp(node: unknown, pointer?: Pointer): string {
  const draw = (one: unknown): string => {
    if (Array.isArray(one)) return one.map(draw).join('')
    if (one === null || one === undefined || typeof one === 'boolean') return ''
    if (typeof one !== 'object') return escape(String(one))
    const { type, props, children } = one as Node
    const hand = pointer !== undefined && props['key'] === pointer.key ? drawPointer(pointer) : ''
    if (type === 'Box') return drawBox(props, draw(children))
    if (type === 'Text') return `<span class="text" style="${textStyle(props)}">${draw(children)}</span>`
    if (type === 'Button') return `<span class="plain${props['plain'] === true ? '' : ' framed'}${props['variant'] === 'primary' ? ' primary' : ''}"><span style="${props['dimColor'] ? 'opacity:.65' : ''}">${children.length > 0 ? draw(children) : escape(String(props['label']))}</span>${hand}</span>`
    if (type === 'Markdown') {
      const [, heading, linked, words] = /^(### )?(?:\[(.*)\]\(.*\)|(.*))$/.exec(String(props['text'])) ?? []
      return `<span class="plain${heading === undefined ? '' : linked === undefined ? ' heading' : ' heading link'}">${linked ?? words ?? ''}${hand}</span>`
    }
    if (type === 'Link') return `<span class="plain link">${children.length > 0 ? draw(children) : escape(String(props['label'] ?? props['href']))}${hand}</span>`
    if (type === 'Svg') return `<img width="${Number(props['width'])}" height="${Number(props['height'])}" src="data:image/svg+xml;base64,${Buffer.from(String(props['source'])).toString('base64')}">`
    throw new Error(`No way to draw a ${type}`)
  }
  return draw(node)
}

const textStyle = (props: Node['props']) =>
  [
    props['color'] !== undefined && `color:${colourOf(props['color'])}`,
    props['bold'] === true && 'font-weight:700',
    props['dimColor'] === true && 'opacity:.65',
    props['size'] === 'caption' && 'font-size:11px;line-height:15px',
    props['tabular'] === true && 'font-variant-numeric:tabular-nums',
  ].filter(Boolean).join(';')

function drawBox(props: Node['props'], inside: string): string {
  const size = (value: unknown, unit: string) => (typeof value === 'number' ? `${value}${unit}` : (SPACES[String(value)] ?? String(value)))
  const css: string[] = []
  for (const name of WIDTHS) if (props[name] !== undefined) css.push(`${dashed(name)}:${size(props[name], 'ch')}`)
  for (const name of HEIGHTS) if (props[name] !== undefined) css.push(`${dashed(name)}:${size(props[name], 'lh')}`)
  for (const name of SAME) if (props[name] !== undefined) css.push(`${dashed(name)}:${String(props[name])}`)
  const isRow = String(props['flexDirection'] ?? 'row').startsWith('row')
  css.push(`flex-wrap:${String(props['flexWrap'] ?? (isRow ? 'wrap' : 'nowrap'))}`)
  if (props['paddingTop'] !== undefined) css.push(`padding-top:${size(props['paddingTop'], 'lh')}`)
  if (props['paddingX'] !== undefined || props['paddingY'] !== undefined) css.push(`padding:${size(props['paddingY'] ?? 0, 'lh')} ${size(props['paddingX'] ?? 0, 'ch')}`)
  if (props['borderStyle'] !== undefined) css.push(`border:1px solid ${colourOf(props['borderColor'])};border-radius:6px`)
  if (props['backgroundColor'] !== undefined) css.push(`background:${colourOf(props['backgroundColor'])}`)
  return `<div class="box" style="${css.join(';')}">${inside}</div>`
}

const ESCAPES = /\x1b\[([\d;]+)m/

/** A row of the terminal with its colours. Grounds meet without gaps, as terminals draw them. */
export function drawAnsi(text: string): string {
  const [first = '', ...rest] = text.split(ESCAPES)
  let html = escape(first)
  for (let i = 0; i < rest.length; i += 2) {
    const [codes = '', words = ''] = [rest[i], rest[i + 1]]
    const [, ink, ground] = /^38;2;(\d+;\d+;\d+)(?:;48;2;(\d+;\d+;\d+))?$/.exec(codes) ?? []
    const rgb = (one: string) => `rgb(${one.replace(/;/g, ',')})`
    html += ink === undefined
      ? escape(words)
      : `<span class="cells" style="width:${[...words].length * CHAR.width}px;color:${rgb(ink)}${ground === undefined ? '' : `;background:${rgb(ground)}`}">${escape(words)}</span>`
  }
  return html
}
