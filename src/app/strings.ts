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
    day: (day: number) => `Maya is on day ${day}`,
    nextDay: 'Next day',
    reset: 'Reset demo',
    resetConfirm: 'Tap again to reset',
    resetDone: 'Back to the start',
    home: 'All views',
  },
  demo: {
    mother: "Maya's phone",
    circle: "Sam's phone",
    nurse: "Nurse Priya's screen",
  },
  notFound: { title: 'This page does not exist', back: 'Go to all views' },
  fictional: 'Fictional people and data. Not for clinical use.',
} as const
