/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { contrastRatio } from './contrast'

const css = readFileSync(resolve(process.cwd(), 'src/ui/theme.css'), 'utf8')

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`)
  if (start < 0) throw new Error(`theme.test: block "${selector}" not found in theme.css`)
  const body = css.slice(start, css.indexOf('}', start))
  const tokens: Record<string, string> = {}
  for (const m of body.matchAll(/--([\w-]+):\s*(#[0-9a-f]{3,6})\b/gi)) {
    if (m[1] && m[2]) tokens[m[1]] = m[2]
  }
  return tokens
}

const day = block(':root')
const themes = { day, night: { ...day, ...block(":root[data-theme='night']") } }

const text: Array<[string, string]> = [
  ['ink', 'ground'],
  ['ink', 'card'],
  ['muted', 'ground'],
  ['muted', 'card'],
  ['on-primary', 'primary'],
  ['on-sheet', 'sheet'],
  ['on-sheet-muted', 'sheet'],
  ['on-accent', 'apricot'],
  ['on-accent', 'sage'],
  ['on-urgent', 'urgent'],
  ['on-urgent-button', 'urgent-button'],
]
const nonText: Array<[string, string]> = [
  ['plum', 'card'],
  ['urgent', 'card'],
]

function ratio(tokens: Record<string, string>, fg: string, bg: string): number {
  const a = tokens[fg]
  const b = tokens[bg]
  if (!a || !b) throw new Error(`theme.test: missing token --${!a ? fg : bg}`)
  return contrastRatio(a, b)
}

describe('contrast maths', () => {
  it('matches known WCAG values', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrastRatio('#fff', '#fff')).toBe(1)
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2)
  })
})

describe.each(Object.entries(themes))('%s theme', (_name, tokens) => {
  it.each(text)('text %s on %s is at least 4.5:1', (fg, bg) => {
    expect(ratio(tokens, fg, bg)).toBeGreaterThanOrEqual(4.5)
  })
  it.each(nonText)('%s on %s is at least 3:1', (fg, bg) => {
    expect(ratio(tokens, fg, bg)).toBeGreaterThanOrEqual(3)
  })
})
