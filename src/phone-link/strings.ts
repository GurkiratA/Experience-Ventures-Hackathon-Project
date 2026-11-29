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
  /** The stage's top-bar control that opens this panel. */
  control: 'Phone',
  controlConnected: 'Phone, connected',
  /** On the projector's copy of Maya's phone, in place of the sample photos. */
  onThePhone: 'On the phone',
  useSample: 'Use a sample photo',
  phone: {
    connected: 'Connected to the demo',
    notConnected: 'Not connected to the demo',
  },
} as const
