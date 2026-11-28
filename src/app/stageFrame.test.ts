import { STAGE_FRAME_STYLE_ID, prepareStageFrame } from './stageFrame'

function makeFrame() {
  const frame = document.createElement('iframe')
  document.body.append(frame)
  return frame
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('prepareStageFrame', () => {
  it("stops call links from opening the dialler, after the screen's own handler ran", () => {
    const frame = makeFrame()
    prepareStageFrame(frame, vi.fn())
    const doc = frame.contentDocument!
    const link = doc.createElement('a')
    link.href = 'tel:5551234567'
    const onclick = vi.fn()
    link.addEventListener('click', onclick)
    doc.body.append(link)

    const event = new (frame.contentWindow as unknown as typeof window).MouseEvent('click', { bubbles: true, cancelable: true })
    link.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(true)
    expect(onclick).toHaveBeenCalledTimes(1)
  })

  it('leaves other links alone', () => {
    const frame = makeFrame()
    prepareStageFrame(frame, vi.fn())
    const doc = frame.contentDocument!
    const link = doc.createElement('a')
    link.href = '#here'
    doc.body.append(link)
    const event = new (frame.contentWindow as unknown as typeof window).MouseEvent('click', { bubbles: true, cancelable: true })
    link.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
  })

  it('adds its style once, however often it is called', () => {
    const frame = makeFrame()
    prepareStageFrame(frame, vi.fn())
    prepareStageFrame(frame, vi.fn())
    expect(frame.contentDocument!.querySelectorAll(`#${STAGE_FRAME_STYLE_ID}`)).toHaveLength(1)
  })

  it("passes the presenter's keys up, unless the screen used the key", () => {
    const frame = makeFrame()
    const onKey = vi.fn()
    prepareStageFrame(frame, onKey)
    const win = frame.contentWindow as unknown as typeof window

    const first = new win.KeyboardEvent('keydown', { key: 'PageDown', cancelable: true })
    win.dispatchEvent(first)
    expect(onKey).toHaveBeenCalledWith({ kind: 'next' })
    expect(first.defaultPrevented).toBe(true)

    onKey.mockClear()
    const used = new win.KeyboardEvent('keydown', { key: 'PageDown', cancelable: true })
    used.preventDefault()
    win.dispatchEvent(used)
    expect(onKey).not.toHaveBeenCalled()
  })

  it('leaves Escape with the screen', () => {
    const frame = makeFrame()
    const onKey = vi.fn()
    prepareStageFrame(frame, onKey)
    const win = frame.contentWindow as unknown as typeof window
    win.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', cancelable: true }))
    expect(onKey).not.toHaveBeenCalled()
  })
})
