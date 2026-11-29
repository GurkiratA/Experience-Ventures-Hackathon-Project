# Vela demo script

About two minutes fifteen seconds, inside the five-minute pitch. Fictional people, fictional data.

## Before you go on

1. Open `/demo` full screen on the projector laptop (1920 x 1080). Day or night: the sun/moon icon, bottom right.
2. Press **R** twice to start clean.
3. Keys: **→** (or the clicker's Page Down) loads the next beat; **1** to **6** jump to a beat; **←** goes back; **F** makes the beat's main view large, **Esc** returns. Keys work after tapping inside a frame.

Each beat puts every view on its starting screen and shows its caption at the top. Do the taps live.

## The six beats

| Beat (time) | Press | Tap | Say | Helps | Criterion |
|---|---|---|---|---|---|
| 1 Set-up (25 s) | → | On the nurse: fill her name, birth date, birth type and a partner's phone, "Add her", finish on "Ready" | "Her nurse sets her up before she leaves hospital: one short form, a QR code for her phone, nothing to install." | Nurse, mother | Feasibility |
| 2 Check-in (25 s) | → | On Maya's phone: Start, one tap per question, see the result | "Every day, a few taps, and the published warning signs tell her what's normal and what isn't." | Mother | Solution matching |
| 3 Bleeding (30 s) | → | Tap the large-clot sample photo, **Send with photo**, Looks right, Neither, then "Call your care team" | "She puts the printed card beside it and takes a photo. The phone measures it against the card, so she doesn't have to judge it herself." | Mother | Creativity, solution matching |
| 4 Nurse (20 s) | → | On the nurse: open Maya at the top of "Needs you now" | "Her nurse sees who needs her first: Maya's answers, her photo against the card, that she tapped call, and one next step. The nurse decides." | Nurse | Solution matching, presentation |
| 5 Gone quiet (20 s) | → | On Sam's phone: "I've checked on her"; then open Maya on the nurse: "Texted Sam", "Sam checked on her", next step "Call her" | "Two days with no check-in, Sam gets a text with no health details, and her nurse sees he checked on her." | Partner, nurse | Solution matching |
| 6 Ask (15 s) | → | On Maya's phone: type a question, Send; on the nurse: "Message her", type a reply, Send; it shows on Maya's phone | "Anything else goes to her own nurse, who answers her herself, not a search engine." | Mother, nurse | Presentation |

Going straight from 2 to 3 to 4 carries her live answers and the photo she sent to the nurse. Pressing a beat's number restarts that beat from its script.

## What is real and what is a stand-in

Real, running in the browser:
- The daily check-in and the bleeding, headache and incision checks, decided by fixed rules in code.
- Measuring a clot or pad from a photo taken beside the printed card, on the phone; she confirms or changes the value.
- The printed card (`card/bleeding-card-letter.pdf`), real-size outlines.
- Live sync between the three views, the nurse's list sorted by urgency, the circle nudges.

Stand-ins:
- Texts to Sam and the nurse's messages: shown in the app, nothing is sent.
- All data lives in this browser; no server, no hospital record.
- The sample photos on the laptop replace a camera.
- The people, phone numbers and history are made up.

## If something fails on stage

- No camera or a bad photo: tap a sample photo under the button (laptop only), or "No card? Answer by hand".
- A view is on the wrong screen: press the beat's number to restart that beat.
- Anything odd: **R** twice, then the number of the beat you were on.
- A frame is hard to read: **F** to enlarge it, **Esc** to go back.
- Late in the day Maya's home says "Check-in overdue" instead of due (it follows the real clock). Start works the same; say "her check-in is due".
- On the nurse, Messages and Her circle are folded; the panel scrolls a little below "Her week" at projector size.

## Honest answers for questions

- **Is it a medical device?** Measuring from a photo would likely need a medical-device licence in Canada before real use (our reading of Health Canada's software guidance: likely Class II; an inference, not a ruling).
- **How accurate is the photo measurement?** Unproven on real photos. It works on our test photos; close to a cut-off it asks her to choose by hand, and she confirms every value.
- **Who set the cut-offs?** The bleeding thresholds and warning signs come from the Ontario PCMCH postpartum sheet. The questionnaire wording, the 911 routing for some signs and the pad cut-offs are team drafts that need a clinician to sign off.
- **Does the app diagnose?** No. Fixed published rules sort what she reports; a nurse decides care.
- **Privacy?** Someone she adds to her circle starts with everything off, and she turns on what they get. The contact the nurse adds at set-up gets only the "she's gone quiet" text. Texts to the circle carry no health details. A photo is measured on her phone and reaches the nurse only if she chooses "Send with photo".
