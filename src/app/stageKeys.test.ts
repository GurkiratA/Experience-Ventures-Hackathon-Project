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
    for (let n = 1; n <= 7; n++) expect(press(String(n))).toEqual({ kind: 'beat', number: n })
  })

  it('switches screens, goes back to the opening screen and resets', () => {
    expect(press('m')).toEqual({ kind: 'screen', screen: 'mother' })
    expect(press('S')).toEqual({ kind: 'screen', screen: 'circle' })
    expect(press('n')).toEqual({ kind: 'screen', screen: 'nurse' })
    expect(press('a')).toEqual({ kind: 'screen', screen: 'all' })
    expect(press('Escape')).toEqual({ kind: 'opening' })
    expect(press('r')).toEqual({ kind: 'reset' })
    expect(press('R')).toEqual({ kind: 'reset' })
  })

  it('no longer enlarges with F', () => {
    expect(press('f')).toBeNull()
  })

  it('leaves Escape to the screen inside a frame', () => {
    expect(press('Escape', {}, true)).toBeNull()
    expect(press('PageDown', {}, true)).toEqual({ kind: 'next' })
  })

  it('ignores shortcuts with modifiers and held keys', () => {
    expect(press('ArrowRight', { ctrlKey: true })).toBeNull()
    expect(press('r', { metaKey: true })).toBeNull()
    expect(press('m', { altKey: true })).toBeNull()
    expect(press('PageDown', { repeat: true })).toBeNull()
  })

  it('ignores other keys', () => {
    expect(press('x')).toBeNull()
    expect(press('Enter')).toBeNull()
    expect(press('Tab')).toBeNull()
  })

  it('leaves keys to fields and choice groups', () => {
    document.body.innerHTML =
      '<input id="i" value="Hi"><textarea id="t">Hi</textarea><div role="radiogroup"><button id="b">x</button></div><input type="radio" id="r">'
    for (const id of ['i', 't', 'b', 'r']) {
      const target = document.getElementById(id)
      expect(press('ArrowRight', { target })).toBeNull()
      expect(press('r', { target })).toBeNull()
      expect(press('s', { target })).toBeNull()
    }
    document.body.innerHTML = ''
  })

  it('lets the arrows and clicker through an empty text box, but not typed letters', () => {
    document.body.innerHTML = '<input id="i"><textarea id="t"></textarea>'
    for (const id of ['i', 't']) {
      const target = document.getElementById(id)
      expect(press('ArrowRight', { target })).toEqual({ kind: 'next' })
      expect(press('PageUp', { target })).toEqual({ kind: 'previous' })
      expect(press('r', { target })).toBeNull()
      expect(press('7', { target })).toBeNull()
      expect(press('m', { target })).toBeNull()
    }
    document.body.innerHTML = ''
  })
})
