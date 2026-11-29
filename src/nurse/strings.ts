import type { BirthType, CheckInStatus, CircleRelationship, NurseActionKind, RuleOutcome, StatusTone, WatchItem } from '@/domain'
import type { ListGroup, StepKind } from './nurseView'

export type CallOutcome = 'reached' | 'no-answer'
export type VisitPlace = 'home' | 'clinic'
export type SendInPlace = 'obstetrical-triage' | 'emergency'

/** End a sentence with one full stop, even when it ends in "a.m." or "p.m.". */
const sentence = (s: string) => (s.endsWith('.') ? s : `${s}.`)

/**
 * Every word on the nurse screen. One file so it can be translated later.
 * Words are the last resort: an icon plus one to four words. Never "detect", never a
 * diagnosis: the screen says what she reported and which rule it met; the nurse decides.
 */
export const nurseStrings = {
  pageTitle: 'Nurse screen',
  skipToList: 'Skip to the list',
  backToList: 'Back to the list',
  nurseName: (name: string) => `Nurse ${name}`,
  heading: 'Who needs you first',
  day: (day: number) => `Day ${day}`,
  addMother: 'Add a mother',

  groups: {
    now: 'Needs you now',
    today: 'Look today',
    fine: 'Fine',
  } satisfies Record<ListGroup, string>,
  nobodyNow: 'No one right now',
  fineShow: 'Show',
  fineHide: 'Hide',

  /** Beside the status dot. Check-in words where the dot comes from her check-in. */
  word: {
    okay: 'Fine',
    'not-sure': 'Not sure',
    'not-okay': 'Not fine',
    missed: 'Missed',
    urgent: 'Contact now',
    contactNow: 'Contact now',
    call911: 'Call 911',
    notYet: 'Not yet',
  } satisfies Record<StatusTone | 'contactNow' | 'call911' | 'notYet', string>,
  outcomeShort: {
    okay: 'okay',
    'not-sure': 'not sure',
    'contact-care-team': 'contact now',
    'call-911': 'call 911',
  } satisfies Record<RuleOutcome, string>,
  checkIn: {
    fine: 'Fine',
    'not-sure': 'Not sure',
    'not-fine': 'Not fine',
    missed: 'Missed',
  } satisfies Record<CheckInStatus, string>,

  /** One reason per row, six words or fewer. */
  row: {
    lowRun: (n: number) => `Low mood ${n} days`,
    quiet: (days: number) => `No check-in for ${days} days`,
    todaysCheckIn: "Today's check-in",
    asked: 'Asked you a question',
    noCheckInYet: 'No check-in yet',
    last: (status: string) => `Last: ${status}`,
    setUpToday: 'Set up today',
    fineToday: 'Fine today',
    reportFallback: (kind: string, outcome: string) => `${kind}: ${outcome}`,
    done: (what: string, time: string) => `${what}, ${time}`,
    new: 'New',
    /** Read after "New" by screen readers. */
    newDetail: 'since you opened this screen',
  },
  when: {
    today: (time: string) => `today, ${time}`,
    yesterday: (time: string) => `yesterday, ${time}`,
    daysAgo: (n: number) => (n === 1 ? '1 day ago' : `${n} days ago`),
    shortToday: (time: string) => time,
    shortYesterday: (time: string) => `Yesterday ${time}`,
    shortDaysAgo: (n: number) => `${n} days ago`,
  },
  announce: {
    moved: (name: string, what: string, position: number) => `${name}: ${what}. Now number ${position} in the list.`,
    toFine: (name: string) => `${name}: moved to fine.`,
    added: (name: string) => `${name} added to your list.`,
  },
  empty: 'Pick a mother',
  notFound: (id: string) => `No mother with id "${id}" on your list.`,

  panel: {
    birthType: { 'c-section': 'C-section', vaginal: 'Vaginal' } satisfies Record<BirthType, string>,
    watch: {
      'blood-pressure': 'Blood pressure',
      bleeding: 'Bleeding',
      mood: 'Mood',
      wound: 'Wound healing',
      feeding: 'Feeding',
    } satisfies Record<WatchItem, string>,
    watchLabel: 'Set-up notes',
  },

  happened: {
    heading: 'What happened',
    why: 'Why this is flagged',
    published: 'Published',
    teamRule: 'Team rule',
    source: 'Source',
    newTab: '(opens in a new tab)',
    shown: (outcome: string) => `Shown "${outcome}"`,
    callTapped: (time: string) => `Tapped call ${time}`,
    answered: (what: string, time: string) => `${what} ${time}`,
    asked: 'She asked',
    lowRun: (n: number) => `Low mood ${n} days`,
    lowRunRule: (n: number) => `${n} low check-ins in a row ("not sure" or "not fine") are flagged for you.`,
    quiet: (days: number) => `No check-in for ${days} days`,
    quietRule: (n: number) => `${n} missed check-ins in a row are flagged, and people she chose are texted.`,
    lastCheckIn: (status: string, when: string) => `Last: ${status}, ${when}`,
    texted: (names: string) => `Texted ${names}`,
    checked: (names: string) => `${names} checked on her`,
    todaysCheckIn: "Today's check-in",
    /** Screen-reader names for her check-in answers, shown as icons. */
    answers: 'Her answers',
    question: {
      feeling: 'Feeling',
      bleeding: 'Bleeding',
      pain: 'New pain',
      incision: 'Incision',
      fever: 'Fever',
      rightNow: 'Right now',
    },
    nothing: 'Nothing new',
    nothingLast: (status: string, when: string) => `Last check-in: ${status}, ${when}`,
    teamRouting: 'Team routing, not clinical',
    bleeding: {
      clot: 'Clot',
      pad: 'Pad',
      time: 'On for',
      noPad: 'No pad',
      rightNow: 'Right now',
    },
    incision: {
      redSwollenOrWarm: 'Red, swollen or warm',
      leakingOrOpening: 'Leaking or opening',
      painWorse: 'Pain getting worse',
    },
    headache: {
      worseThanUsual: 'Worse than usual',
      visionChanged: 'Vision changed',
      painRelief: 'Tylenol or Advil',
    },
    mark: { line: 'Meets the line', look: 'To look at' },
  },

  /** What is done: past tense, for rows and the done line. */
  done: {
    called: 'Called her',
    messaged: 'Messaged her',
    'booked-visit': 'Booked a visit',
    'sent-in': 'Sent her in',
    'nudged-circle': 'Nudged her circle',
    reviewed: 'Reviewed',
  } satisfies Record<NurseActionKind, string>,

  step: {
    heading: 'Next step',
    nothing: 'Nothing open',
    button: {
      call: 'Call her',
      message: 'Message her',
      nudge: 'Nudge her circle',
      visit: 'Book a visit',
      'send-in': 'Send her in',
    } satisfies Record<StepKind, string>,
    done: 'Done',
    send: 'Send',
    cancel: 'Cancel',
    doneLine: (what: string, who: string, when: string) => `${what} · ${who} · ${when}`,
    callOutcomes: { reached: 'Spoke with her', 'no-answer': 'No answer' } satisfies Record<CallOutcome, string>,
    callWho: (name: string) => `Call ${name}`,
    visitWhen: 'When',
    visitWhere: 'Where',
    visitPlaces: { home: 'Home visit', clinic: 'Clinic visit' } satisfies Record<VisitPlace, string>,
    slotTomorrow: (time: string) => `Tomorrow, ${time}`,
    slotOnDay: (weekday: string, time: string) => `${weekday}, ${time}`,
    sendWhere: 'Where to',
    sendPlaces: {
      'obstetrical-triage': 'Obstetrical triage',
      emergency: 'Emergency',
    } satisfies Record<SendInPlace, string>,
    nudgeWhich: 'Text',
    nudgeTo: (names: string) => `To ${names}`,
    nudgeNobody: 'She chose no one for nurse texts',
    error: (message: string) => `Not saved. ${message}`,
    /** Default words on her phone, from the nurse's choices. */
    toMother: {
      calledReached: (nurse: string) => `Nurse ${nurse} spoke with you.`,
      calledNoAnswer: (nurse: string) => `Nurse ${nurse} tried to call you. Please call back when you can.`,
      bookedVisit: (nurse: string, place: string, slot: string) => sentence(`Nurse ${nurse} booked a ${place} for you: ${slot}`),
      sentIn: (nurse: string, place: string) => `Nurse ${nurse} asks you to go to ${place} now. Show them Recent birth in Vela.`,
      nudged: (nurse: string, names: string) => `Nurse ${nurse} texted ${names} to check on you.`,
    },
    placeInMessage: {
      home: 'home visit',
      clinic: 'clinic visit',
      'obstetrical-triage': 'obstetrical triage',
      emergency: 'the emergency department',
    } satisfies Record<VisitPlace | SendInPlace, string>,
    /** The care-team record (nurse only). */
    record: {
      bookedVisit: (place: string, slot: string) => `${place}: ${slot}`,
    },
  },

  week: {
    heading: 'Her week',
    today: 'Today',
    day: (day: number) => `Day ${day}`,
    dayLabel: (day: number, status: string) => `Day ${day}: ${status}`,
    notHome: 'Not home yet',
    openToday: 'Not yet',
    noCheckIn: 'No check-in yet',
    all: 'All days',
    hideAll: 'Hide days',
  },

  messages: {
    heading: 'Messages',
    label: (name: string) => `Messages with ${name}`,
    reply: (name: string) => `Reply to ${name}`,
    placeholder: 'Write a reply',
    send: 'Send',
    quick: 'Quick replies',
    quickReplies: ["I'll call you shortly.", 'Thanks, I read this.', 'Please do your check-in today.'],
    error: (message: string) => `Not sent. ${message}`,
    notRecorded: (message: string) => `Sent, but not marked done. ${message}`,
    count: (n: number) => (n === 1 ? '1 message' : `${n} messages`),
  },

  circle: {
    heading: 'Her circle',
    people: (n: number) => (n === 1 ? '1 person' : `${n} people`),
    relationship: {
      partner: 'Partner',
      parent: 'Parent',
      friend: 'Friend',
      volunteer: 'Volunteer',
      other: 'Circle',
    } satisfies Record<CircleRelationship, string>,
    checked: (time: string) => `Checked on her ${time}`,
    texted: (time: string) => `Texted ${time}`,
    notTexted: 'Not texted',
    noNurseTexts: 'No nurse texts',
  },

  history: {
    heading: 'Since birth',
    legend: 'Key',
    week: (w: number) => `Week ${w}`,
    hospital: 'In hospital',
    openToday: 'Today, not answered yet',
    noRecord: 'No record',
    report: (kind: string, outcome: string) => `${kind}: ${outcome}`,
    cell: (day: number, parts: string) => `Day ${day}: ${parts}`,
    log: 'Done',
    logLine: (what: string, who: string, when: string) => `${what} · ${who} · ${when}`,
  },

  report: {
    kind: { bleeding: 'Bleeding check', headache: 'Headache check', incision: 'Incision check' } as Record<string, string>,
    otherKind: (kind: string) => `${kind.charAt(0).toUpperCase()}${kind.slice(1).replace(/-/g, ' ')} check`,
  },

  setup: {
    title: 'Add a mother',
    name: 'Her name',
    namePlaceholder: 'Ana P.',
    nameMissing: 'Type her name.',
    savedAlready: (name: string) => `${name} is saved. Fix the contact and add again.`,
    birthDate: 'Birth date',
    birthDateMissing: 'Pick her birth date.',
    birthDateFuture: 'Birth date is in the future.',
    birthType: 'Birth',
    birthTypeMissing: 'Pick vaginal or C-section.',
    watch: 'Anything to watch',
    none: 'None',
    note: 'Note',
    optional: '(optional)',
    contact: 'Partner or helper',
    contactName: 'Name',
    contactPhone: 'Phone',
    contactPhoneMissing: 'Add a phone for the partner or helper.',
    contactHint: 'Texted if she goes quiet',
    submit: 'Add her',
    error: (message: string) => `Not saved. ${message}`,
  },

  ready: {
    title: (name: string) => `${name} is ready`,
    qrLabel: (name: string) => `QR code that opens ${name}'s phone view`,
    link: 'Her link',
    card: 'Card handed over',
    nothingToInstall: 'Opens in her phone browser. Nothing to install.',
    done: 'Done',
  },
} as const
