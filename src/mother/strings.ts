/**
 * Every word on the mother's screens. Plain, short, sentence case; every answer
 * also has an icon or a picture. One file so it can be translated later.
 * Words for the fixed vocabulary (Fine, Soaked, Egg or bigger ...) live in src/ui/strings.ts.
 * Never "detect", never a diagnosis: the app measures against the published rule and a nurse decides.
 */
export const motherStrings = {
  pageTitle: "Mother's phone",
  notFound: 'This mother is not in the demo data.',
  pageNotFound: 'This page is not here.',
  goHome: 'Go home',
  home: 'Home',
  fictional: 'Fictional demo. Not for clinical use.',

  greeting: (firstName: string) => `Hi ${firstName}`,

  theme: {
    night: 'Night',
    label: 'Night mode',
  },

  checkIn: {
    question: 'How are you feeling today?',
    hint: 'Your body and your mood. One tap.',
    today: 'Today',
    change: 'Change',
    saveFailed: (code: string) => `Not saved. Please tap again. (${code})`,
  },

  next: {
    title: 'What happens next',
    nurseReads: (nurse: string, time: string) => `Nurse ${nurse} reads it by ${time}`,
    circleSees: (names: string) => `${names} can see that you checked in. Not your answer.`,
    nobodyElse: 'Nobody else sees your answer.',
    checkBelow: 'Bleeding or a headache? Check it below.',
    unsafeIntro: 'Ontario’s advice:',
  },

  lowRun: {
    title: 'A few hard days in a row',
    body: 'Thank you for telling us.',
    circleNote: (names: string) => `${names} will get a gentle note, as you chose. No details.`,
    nurseSees: (nurse: string) => `Nurse ${nurse} can see this too.`,
  },

  nurseNote: {
    title: (nurse: string) => `From Nurse ${nurse}`,
    when: (day: number, time: string) => `Day ${day}, ${time}`,
  },

  checks: {
    title: 'Check now',
    hint: 'Any time, day or night.',
    bleeding: 'Check bleeding',
    headache: 'Headache',
  },

  links: {
    circle: 'My circle',
    recentBirth: 'Recent birth, for the ER',
  },

  careTeam: {
    nurseName: (name: string) => `Nurse ${name}`,
    readsBy: (time: string) => `Reads by ${time}`,
    ifYouGoQuiet: 'If you go quiet',
    seesCheckIn: 'Sees that you checked in',
  },

  flow: {
    back: 'Back',
    step: (n: number, total: number) => `${n} of ${total}`,
    stepLabel: (n: number, total: number) => `Step ${n} of ${total}`,
    signs911: '911',
    signs911Label: 'When to call 911',
    saveFailed: (code: string) => `Not sent. Please tap again. (${code})`,
  },

  met: {
    title: 'Contact your care team now',
    body: 'Your answers meet a warning sign. Answer this last one so your nurse gets the report.',
    call: 'Call',
    callLabel: 'Call your care team',
  },

  bleeding: {
    title: 'Check bleeding',
    whatQuestion: 'What do you want to check?',
    whatHint: 'Keep the card next to you.',
    clot: 'A clot',
    pad: 'My pad',
    clotQuestion: 'Which outline is the biggest clot closest to?',
    clotHint: 'Hold it next to the card.',
    padQuestion: 'Which picture looks like your pad?',
    padHint: 'Match it to the pads on the card.',
    timeQuestion: 'When did you put this pad on?',
    timeHint: 'How long ago.',
    nowQuestion: 'Any of these right now?',
    nowHint: 'Pick one.',
  },

  headache: {
    title: 'Headache',
    worseQuestion: 'Is it sudden, very bad, or not like your usual headaches?',
    worseHint: 'Worse than usual or different.',
    visionQuestion: 'Has your vision changed suddenly?',
    visionHint: 'Blurry, spots, flashing lights, or losing part of what you see.',
    reliefQuestion: 'Did Tylenol or Advil help?',
    reliefHint: 'Pain medicine from the store.',
  },

  outcome: {
    nurseHasReport: (nurse: string) => `Nurse ${nurse} has your report.`,
    careTeamHasReport: 'Your care team has your report.',
    showEr: 'Show the ER: recent birth',
    sourceLabel: 'Ontario PCMCH warning signs, March 2026',
    source911Label: 'Ontario PCMCH warning signs, March 2026, and the Vela 911 rule',
    callCareTeam: 'Call your care team',
    call911: 'Call 911',
    okayTitle: 'Within the published line',
    okayBody: 'Nothing you told us meets a warning sign.',
    notSureTitle: 'Your nurse will look at this',
    nurseCanSee: (nurse: string) => `Nurse ${nurse} can see this.`,
    careTeamCanSee: 'Your care team can see this.',
    ifWorse: 'If anything changes, check again.',
    youToldUs: 'What you told us',
    done: 'Done',
    notFound: 'This report is not here.',
    /** Plain words for the "not sure" rules, shown to her (the rule text itself is written for the nurse). */
    notSureReason: {
      'bleeding.not-sure.clot-loonie': 'A loonie-size clot is below the egg line. Your nurse will look.',
      'bleeding.not-sure.pad-filling-fast': 'Your pad is filling fast, but slower than the one-hour line. Your nurse will look.',
      'headache.not-sure.unsure-answer': 'You were not sure, so your nurse will look.',
    } as Record<string, string>,
  },

  summary: {
    bleeding: 'Bleeding check',
    headache: 'Headache check',
    clot: 'Biggest clot',
    pad: 'Pad',
    padValue: (fill: string, time: string) => `${fill}, on for ${time.toLowerCase()}`,
    rightNow: 'Right now',
    worse: 'Sudden or very bad',
    vision: 'Vision changed',
    relief: 'Tylenol or Advil',
  },

  emergency: {
    heading: 'When to call 911',
    intro: 'Call 911 now if:',
    alsoIntro: 'Ontario’s advice:',
    back: 'Back to my check',
    backHome: 'Back',
  },

  er: {
    title: 'Recent birth',
    showThis: 'Please show this to the triage nurse.',
    gaveBirth: (days: number) => (days === 1 ? 'Gave birth 1 day ago' : `Gave birth ${days} days ago`),
    birthType: { vaginal: 'Vaginal birth', 'c-section': 'C-section' },
    birthDate: (date: string) => `Birth date: ${date}`,
    discharged: (day: number) => `Went home on day ${day}`,
    tonightsReport: 'Tonight’s report',
    todaysReport: 'Today’s report',
    lastReport: 'Last report',
    noReport: 'No report today.',
    reportAt: (what: string, time: string) => `${what}, ${time}`,
    ruleMet: 'Rules met:',
    todaysCheckIn: 'Today’s check-in',
    careTeam: 'Care team',
    nurse: (name: string) => `Nurse ${name}, postpartum nurse`,
    call: (phone: string) => `Call ${phone}`,
  },

  splash: {
    label: 'Vela',
  },
} as const
