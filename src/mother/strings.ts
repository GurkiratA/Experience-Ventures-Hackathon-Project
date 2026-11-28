/**
 * Every word on the mother's screens. Plain, short, sentence case; every answer
 * also has an icon. One file so it can be translated later.
 * Words for the fixed vocabulary (Fine, Soaked, Egg or bigger ...) live in src/ui/strings.ts.
 */
export const motherStrings = {
  pageTitle: "Mother's phone",
  greeting: (firstName: string) => `Hi ${firstName}`,
  checkInQuestion: 'How are you today?',
  checkInSaved: 'Saved. Your nurse will see it.',
  checkBleeding: 'Check bleeding',
  headache: 'Headache',
  comingSoon: 'Coming next: the bleeding and headache steps.',
  careTeamTitle: 'Your care team',
  nurseName: (name: string) => `Nurse ${name}`,
  readsBy: (time: string) => `Reads by ${time}`,
  ifYouGoQuiet: 'If you go quiet',
  canHelp: 'Can be asked to help',
  fromYourNurse: 'From your nurse',
  notFound: 'This mother is not in the demo data.',
} as const
