import { PRODUCT_NAME } from './product'

/** Words on the presenter and projector pages. One file so they can be translated later. */
export const appStrings = {
  productName: PRODUCT_NAME,
  pageTitle: (view?: string) => (view ? `${view} · ${PRODUCT_NAME}` : PRODUCT_NAME),
  /** The plain views, each on its own, for a phone or a second laptop (the stage's "Views" menu). */
  views: {
    label: 'Views',
    title: 'Each view on its own',
    hint: 'Opens in a new tab. On a phone, use the same address with this path.',
    list: {
      mother: { title: "Maya's phone", path: '/mother' },
      circle: { title: "Sam's phone", path: '/circle' },
      nurse: { title: "Nurse Priya's screen", path: '/nurse' },
      gallery: { title: 'Component gallery', path: '/gallery' },
    },
  },
  controls: {
    title: 'Demo controls',
    toDay: 'Day mode',
    toNight: 'Night mode',
    reset: 'Reset demo',
    resetConfirm: 'Tap again to reset',
    resetDone: 'Back to the start',
  },
  demo: {
    /** Page title of the stage. */
    title: 'Stage',
    /** Each screen's frame title. */
    mother: "Maya's phone",
    circle: "Sam's phone",
    nurse: "Nurse Priya's screen",
    /** The switcher at the top of the stage: one screen, or all three. */
    screens: { mother: "Maya's phone", circle: "Sam's phone", nurse: 'Nurse Priya', all: 'All three' },
    switcherLabel: 'Screen',
    /** Read after a screen's name when something reached it while it was not on show. */
    screenNews: 'something new',
    showScreen: (screen: string) => `Show ${screen}`,
    starting: 'Starting the demo on beat 1',
    /** Each beat: a short name for the presenter's strip, and one caption (eight words or fewer) for the room. */
    beats: {
      'check-in': { label: 'Check-in', caption: "A few taps tell her what's normal" },
      bleeding: { label: 'Bleeding', caption: "She doesn't have to judge it herself" },
      quiet: { label: 'Gone quiet', caption: 'Two quiet days, and Sam checks on her' },
      'low-mood': { label: 'Low mood', caption: 'Her nurse asks Sam to check on her' },
      nurse: { label: 'Who first', caption: 'Her nurse sees who needs her first' },
      ask: { label: 'Ask', caption: 'Her question reaches her own nurse' },
      setup: { label: 'Set-up', caption: 'Her nurse sets her up in a minute' },
    },
    /** The three parts, one per pillar on the slides. */
    parts: { mother: 'The mother', circle: 'Her circle', nurse: 'Her nurse' },
    /** Shown quietly under the caption after a part's last beat. */
    backToSlides: 'Back to the slides',
    stripLabel: 'Story beats',
    beatWord: 'Beat',
    beatFailed: (n: number) => `Beat ${n} did not load. Press it again; the console has the cause.`,
    keys: "Clicker or arrows: next and previous beat. 1 to 7: a beat. M, S, N: one screen. A: all three. Esc: the beat's first screen. R twice: reset.",
  },
  notFound: { title: 'This page does not exist', back: 'Go to the demo' },
  fictional: 'Fictional people and data. Not for clinical use.',
} as const
