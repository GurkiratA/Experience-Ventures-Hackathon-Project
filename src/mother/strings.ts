/**
 * Every word on the mother's screens. As few as possible: a question, answers of an
 * icon plus one to four words, a headline and one sentence. No paragraphs, no sources,
 * no text that explains how the product works. One file so it can be translated later.
 * Words for the fixed vocabulary (Fine, Soaked, Getting lighter ...) live in src/ui/strings.ts.
 * Never "detect", never a diagnosis: she says what she noticed, the rules route it, a nurse decides.
 */
export const motherStrings = {
  pageTitle: "Mother's phone",
  notFound: 'This mother is not in the demo data.',
  pageNotFound: 'This page is not here.',
  goHome: 'Go home',
  home: 'Home',
  fictional: 'Fictional demo. Not for clinical use.',

  greeting: (firstName: string) => `Hi ${firstName}`,
  day: (day: number) => `Day ${day}`,

  /** Only NightSwitch.tsx reads this, and no screen renders it any more: remove both together. */
  theme: {
    night: 'Night',
    label: 'Night mode',
  },

  more: {
    button: 'More',
    circle: 'My circle',
    recentBirth: 'Recent birth, for the ER',
  },

  today: {
    title: 'Today’s check-in',
    overdue: 'Check-in overdue',
    start: 'Start',
    done: 'Done for today',
    nurseHasIt: (nurse: string) => `Nurse ${nurse} has it`,
    careTeamHasIt: 'Your care team has it',
    week: 'Your week',
    dayDot: (day: number, state: string) => `Day ${day}: ${state}`,
    dotState: { open: 'not yet', hospital: 'in hospital', missed: 'missed' },
  },

  nurseLine: {
    label: (nurse: string, words: string) => `From Nurse ${nurse}: ${words}`,
    fallback: {
      called: (nurse: string) => `Nurse ${nurse} called you`,
      'booked-visit': (nurse: string) => `Nurse ${nurse} booked a visit`,
      'sent-in': (nurse: string) => `Nurse ${nurse} asks you to come in`,
    },
  },

  checks: {
    title: 'Something not right?',
    bleeding: 'Bleeding',
    headache: 'Headache',
    incision: 'Incision',
    other: 'Something else',
  },

  ask: 'Ask your nurse',
  /** Screen-reader name of "Ask your nurse" while it shows the dot: her nurse replied since she last looked. */
  askUnread: 'Ask your nurse, new reply',

  flow: {
    back: 'Back',
    stepLabel: (n: number, total: number) => `Step ${n} of ${total}`,
    signs911: '911',
    signs911Label: 'When to call 911',
    saveFailed: (code: string) => `Not sent. Please tap again. (${code})`,
  },

  met: {
    title: 'Contact your care team now',
    call: 'Call',
    callLabel: 'Call your care team',
  },

  checkIn: {
    title: 'Daily check-in',
    feeling: 'How are you feeling today?',
    bleeding: 'How is your bleeding?',
    pain: 'Any new pain?',
    incision: 'How does your incision look?',
    fever: 'Fever or chills?',
    rightNow: 'Any of these right now?',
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
    visionQuestion: 'Has your vision changed suddenly?',
    visionHint: 'Blurry, spots or flashing lights',
    reliefQuestion: 'Did Tylenol or Advil help?',
  },

  incision: {
    title: 'Incision',
    redQuestion: 'Is it red, swollen or warm?',
    leakingQuestion: 'Is it leaking or opening?',
    painQuestion: 'Is the pain getting worse?',
  },

  outcome: {
    okayTitle: 'All good',
    okayTodayTitle: 'All good today',
    okayBody: 'Check again if anything changes.',
    okayTodayBody: 'See you tomorrow.',
    notSureTitle: (nurse: string) => `Nurse ${nurse} will look at this today`,
    notSureTitleNoNurse: 'Your nurse will look at this today',
    notSureBody: 'Nothing else to do.',
    nurseHasReport: (nurse: string) => `Nurse ${nurse} has your report`,
    nurseHasCheckIn: (nurse: string) => `Nurse ${nurse} has your check-in`,
    careTeamHasReport: 'Your care team has your report',
    callCareTeam: 'Call your care team',
    call911: 'Call 911',
    done: 'Done',
    notFound: 'This report is not here.',
    /** Only ErLink.tsx reads this, and no screen renders it any more: remove both together. */
    showEr: 'Show the ER: recent birth',
    /** One sentence per rule, in her words, for the urgent screens. Missing rules fall back to `fallback`. */
    reason: {
      'bleeding.call-911.faint-or-racing-with-heavy-bleeding': 'You told us about heavy bleeding with fainting or a racing heart.',
      'bleeding.contact.pad-soaked-within-an-hour': 'Your pad soaked through in under an hour.',
      'bleeding.contact.clot-larger-than-egg': 'You told us about a clot as big as the egg.',
      'bleeding.contact.faint-or-racing': 'You told us you feel faint or your heart is racing.',
      'headache.contact.sudden-or-very-bad': 'You told us your headache is sudden or very bad.',
      'headache.contact.vision-changed': 'You told us your vision changed suddenly.',
      'headache.contact.not-helped-by-pain-medicine': 'You told us Tylenol or Advil did not help.',
      'incision.contact.red-swollen-or-warm': 'You told us your incision is red, swollen or warm.',
      'incision.contact.leaking-or-opening': 'You told us your incision is leaking or opening.',
      'incision.contact.pain-getting-worse': 'You told us the pain is getting worse.',
      'checkin.call-911.feel-unsafe': 'You told us you feel unsafe.',
      'checkin.call-911.chest-pain': 'You told us about chest pain.',
      'checkin.call-911.hard-to-breathe': 'You told us it is hard to breathe.',
      'checkin.call-911.thoughts-of-harm': 'You told us about thoughts of harm.',
      'checkin.contact.very-sad-or-anxious': 'You told us you feel very sad or anxious.',
      'checkin.contact.strong-belly-pain': 'You told us about strong belly pain.',
      'checkin.contact.fever-38-or-higher': 'You told us about a fever of 38°C or higher.',
      'checkin.contact.chills-or-very-unwell': 'You told us about chills or feeling very unwell.',
    } as Record<string, string>,
    fallback: 'You told us something your nurse needs to know now.',
  },

  summary: {
    bleeding: 'Bleeding check',
    headache: 'Headache check',
    incision: 'Incision check',
    clot: 'Biggest clot',
    pad: 'Pad',
    padValue: (fill: string, time: string) => `${fill}, on for ${time.toLowerCase()}`,
    rightNow: 'Right now',
    worse: 'Sudden or very bad',
    vision: 'Vision changed',
    relief: 'Tylenol or Advil',
    red: 'Red, swollen or warm',
    leaking: 'Leaking or opening',
    painWorse: 'Pain getting worse',
  },

  emergency: {
    heading: 'When to call 911',
    body: 'Chest pain, hard to breathe, thoughts of harm, heavy bleeding with fainting, or you feel unsafe.',
    back: 'Back to my check',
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
    todaysCheckIn: 'Today’s check-in',
    careTeam: 'Care team',
    nurse: (name: string) => `Nurse ${name}, postpartum nurse`,
    call: (phone: string) => `Call ${phone}`,
  },

  splash: {
    label: 'Vela',
  },
} as const
