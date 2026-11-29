import { stageKeyFor } from './stageKeys'

type KeyInit = Partial<Parameters<typeof stageKeyFor>[0]>
const press = (key: string, init: KeyInit = {}, inFrame = false) =>
  stageKeyFor({ key, target: document.body, altKey: false, ctrlKey: false, metaKey: false, repeat: false, ...init }, inFrame)

describe('stageKeyFor', () => {
  it('moves through the beats with a clicker or the arrows', () => {
    expect(press('PageDown')).toEqual({ kind: 'next' })
    expect(press('ArrowRight')).toEqual({ kind: 'next' })
    expect(press('PageUp')).toEqual({ kind: 'previous' })
    expect(press('ArrowLeft')).toEqual({ kind: 'previous' })
  })

  it('jumps to a beat by number', () => {
    for (let n = 1; n <= 6; n++) expect(press(String(n))).toEqual({ kind: 'beat', number: n })
  })

  it('enlarges, shrinks and resets', () => {
    expect(press('f')).toEqual({ kind: 'enlarge' })
    expect(press('F')).toEqual({ kind: 'enlarge' })
    expect(press('Escape')).toEqual({ kind: 'shrink' })
    expect(press('r')).toEqual({ kind: 'reset' })
    expect(press('R')).toEqual({ kind: 'reset' })
  })

  it('leaves Escape to the screen inside a frame', () => {
    expect(press('Escape', {}, true)).toBeNull()
    expect(press('PageDown', {}, true)).toEqual({ kind: 'next' })
  })

  it('ignores shortcuts with modifiers and held keys', () => {
    expect(press('ArrowRight', { ctrlKey: true })).toBeNull()
    expect(press('r', { metaKey: true })).toBeNull()
    expect(press('f', { altKey: true })).toBeNull()
    expect(press('PageDown', { repeat: true })).toBeNull()
  })

  it('ignores other keys', () => {
    expect(press('a')).toBeNull()
    expect(press('Enter')).toBeNull()
  })

  it('leaves keys to fields and choice groups', () => {
    document.body.innerHTML = '<input id="i"><textarea id="t"></textarea><div role="radiogroup"><button id="b">x</button></div>'
    for (const id of ['i', 't', 'b']) {
      const target = document.getElementById(id)
      expect(press('ArrowRight', { target })).toBeNull()
      expect(press('r', { target })).toBeNull()
    }
    document.body.innerHTML = ''
  })
})
