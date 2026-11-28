/** Every word on the circle (partner, family, friends) screens. One file so it can be translated later. */
export const circleStrings = {
  pageTitle: "Partner's phone",
  heading: (name: string) => `Hi ${name}`,
  texts: 'Texts',
  textsFrom: (product: string) => `From ${product}. In this demo nothing is really sent.`,
  noTexts: 'No texts yet.',
  tasks: 'Ways you can help',
  noTasks: 'Nothing asked of you right now.',
  checkedIn: (mother: string) => `${mother} checked in today.`,
  notCheckedIn: (mother: string) => `${mother} hasn't checked in yet today.`,
  accept: "I'll do it",
  done: 'Done',
  taskStatus: { open: 'Asked', accepted: 'You said yes', done: 'Done', returned: 'Back with the nurse' },
  notFound: 'This person is not in the demo data.',
  comingSoon: 'Coming next: her choices about who is told what.',
} as const
