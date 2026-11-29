import { PRODUCT_NAME } from './product'

/** Words on the presenter and projector pages. One file so they can be translated later. */
export const appStrings = {
  productName: PRODUCT_NAME,
  pageTitle: (view?: string) => (view ? `${view} · ${PRODUCT_NAME}` : PRODUCT_NAME),
  home: {
    title: 'Pick a view',
    intro: 'Fictional demo. Open each view in its own tab or device; changes in one appear in the others.',
    views: {
      mother: { title: "Mother's phone", detail: 'Maya, day 9 after a C-section' },
      nurse: { title: 'Nurse screen', detail: 'Priya, sorted by who needs her first' },
      circle: { title: "Partner's phone", detail: "Sam, in Maya's circle" },
      demo: { title: 'Projector', detail: 'All three side by side' },
      gallery: { title: 'Component gallery', detail: 'Every shared piece, every state' },
    },
  },
  controls: {
    title: 'Demo controls',
    dayShort: (day: number) => `Day ${day}`,
    day: (day: number) => `Maya is on day ${day}`,
    nextDay: 'Next day',
    toDay: 'Day mode',
    toNight: 'Night mode',
    reset: 'Reset demo',
    resetConfirm: 'Tap again to reset',
    resetDone: 'Back to the start',
    home: 'All views',
  },
  demo: {
    mother: "Maya's phone",
    circle: "Sam's phone",
    nurse: "Nurse Priya's screen",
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
    enlarge: (view: string) => `Enlarge ${view}`,
    shrink: (view: string) => `${view}: back to all three`,
    keys: 'Clicker or arrows: next and previous beat. 1 to 7: a beat. F: enlarge. Esc: all three. R twice: reset.',
  },
  notFound: { title: 'This page does not exist', back: 'Go to all views' },
  fictional: 'Fictional people and data. Not for clinical use.',
} as const
