/** Every word on the "Ask your nurse" screens. Sentence case. Plain words only: no paragraphs, no rules. */
export const messageStrings = {
  pageTitle: 'Ask your nurse',
  home: 'Home',
  heading: 'Ask your nurse',
  notFound: "We couldn't find this mother.",
  readsBy: (nurseName: string, time: string) => `Nurse ${nurseName} reads messages by ${time}`,
  threadLabel: (nurseName: string | undefined) => (nurseName ? `Messages with Nurse ${nurseName}` : 'Messages with your nurse'),
  boxLabel: 'Your message',
  boxPlaceholder: 'Type your message',
  send: 'Send',
  notSent: (error: string) => `Not sent. ${error}`,
  unknownError: 'Please try again.',
  urgentCall: 'For anything urgent, call',
  thread: {
    you: 'You:',
    nurse: (name: string | undefined) => (name ? `Nurse ${name}:` : 'Nurse:'),
    mother: (name: string | undefined) => (name ? `${name}:` : 'Mother:'),
    today: 'Today',
    yesterday: 'Yesterday',
  },
} as const
