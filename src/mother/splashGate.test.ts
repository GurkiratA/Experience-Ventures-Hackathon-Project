import { isMotherHomePath, markAppOpened, resetSplashGateForTests, shouldPlaySplash } from './splashGate'

describe('opening screen gate', () => {
  beforeEach(resetSplashGateForTests)

  it('plays only when the app opens on home', () => {
    expect(shouldPlaySplash('/mother')).toBe(true)
    expect(shouldPlaySplash('/mother/')).toBe(true)
    expect(shouldPlaySplash('/mother/bleeding')).toBe(false)
    expect(shouldPlaySplash('/mother/911')).toBe(false)
    expect(shouldPlaySplash('/mother/result/abc')).toBe(false)
  })

  it('plays once per app open, never between screens', () => {
    markAppOpened()
    expect(shouldPlaySplash('/mother')).toBe(false)
  })

  it('knows home', () => {
    expect(isMotherHomePath('/mother')).toBe(true)
    expect(isMotherHomePath('/mother/er')).toBe(false)
  })
})
