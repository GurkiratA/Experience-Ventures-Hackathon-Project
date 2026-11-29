/** Words for the phone link: the presenter's panel and the line on the phone. One file so they can be translated later. */
export const phoneLinkStrings = {
  pageTitle: 'Phone link',
  title: 'Take the photo on your phone',
  intro: 'Scan with the phone camera. It opens Maya’s bleeding check; what she sends shows on the nurse screen.',
  qrLabel: 'QR code for the phone’s address',
  address: 'Address',
  otherAddresses: 'Other addresses on this laptop',
  connected: (phones: number) => (phones === 1 ? 'Phone connected' : `${phones} phones connected`),
  noPhone: 'No phone yet.',
  hotspotTip: 'Not connecting? Put the laptop on the phone’s hotspot.',
  serverDown: 'The demo server is not answering. Is npm run phone still running?',
  noAddress: 'This laptop has no network address. Join the phone’s hotspot.',
  notPhoneMode: 'Start the demo with npm run phone to use a phone.',
  /** The copy online (or `npm run preview:hosted`): any network works. */
  hosted: {
    noPhone: 'No phone yet. Wi-Fi or mobile data both work.',
    starting: 'Starting a demo room…',
    /** A phone holds the demo's one phone seat but has not polled for a minute. */
    phoneAway: 'The phone in this demo has not been seen for a minute.',
    letAnotherIn: 'Let another phone in',
    serverDown: 'The demo server is not answering. Check this laptop’s internet, or use a sample photo.',
    notShared: 'Sharing is not set up on this copy, so a phone cannot join. Use a sample photo, or add the Redis store (DEMO.md, “Putting it online”).',
  },
  /** The stage's top-bar control that opens this panel. */
  control: 'Phone',
  controlConnected: 'Phone, connected',
  /** On the projector's copy of Maya's phone, in place of the sample photos. */
  onThePhone: 'On the phone',
  useSample: 'Use a sample photo',
  phone: {
    connected: 'Connected to the demo',
    notConnected: 'Not connected to the demo',
    refused: 'Another phone is already in this demo',
  },
} as const
