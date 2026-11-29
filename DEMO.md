# Vela demo script

About 110 seconds of live demo in three parts, inside the five-minute pitch. Each part follows its pillar's slide: leave the slides, show the part, go back. Fictional people, fictional data.

## Before you go on

1. Open `/` full screen on the projector laptop (1920 x 1080). It starts clean on beat 1 and the address becomes `/demo`, so a reload keeps your place. Day or night: the moon/sun icon, top right.
2. Keys:
   - **→** (or the clicker's Page Down) loads the next beat, **←** goes back, **1** to **7** jump to a beat.
   - **M**, **S**, **N** show Maya's phone, Sam's phone or Nurse Priya; **A** shows all three side by side (**A** again or **Esc**: back to the beat's first screen).
   - **R** twice resets (no beat loaded).
   - Keys work after a press in the top bar and after tapping inside a screen, and → still works from an empty text box. After typing in a screen, letters go into its text box: click the screen's name in the bar instead.

One screen holds the room at a time, large in the middle. Each beat opens on the screen where its action is, with its caption at the top. Everything you press is in the bar at the top: the three parts with their beats (the current one marked), the screen switcher, **Views** (each view on its own, for a phone or a second laptop), day or night, reset. A dot on a screen's button means something just reached that screen (a text on Sam's phone, a reply on Maya's): press it to show it. After a part's last beat, "Back to the slides" shows beside the caption: go back to the slides then, no key needed.

## Part 1: The mother (beats 1 and 2, 40 s)

Follows the slide "Live demo 1 of 3 · The mother".

| Beat (time) | Press | Tap | Say | Helps | Criterion |
|---|---|---|---|---|---|
| 1 Check-in (18 s) | Open `/` (or →); opens on Maya's phone | Start, one tap per question, see the result | "Every day, a few taps, and the published warning signs tell her what's normal and what isn't." | Mother | Solution matching |
| 2 Bleeding (22 s) | →; Maya's phone | Tap the large-clot sample photo, **Send with photo**, Looks right, Neither, then "Call your care team" | "She puts the printed card beside it and takes a photo. The phone measures it against the card, so she doesn't have to judge it herself." | Mother | Creativity, solution matching |

Back to the slides: "That's her side. But she's exhausted, and some days she won't open the app at all."

## Part 2: Her circle (beats 3 and 4, 28 s)

Follows the slide "Live demo 2 of 3 · Her circle".

| Beat (time) | Press | Tap | Say | Helps | Criterion |
|---|---|---|---|---|---|
| 3 Gone quiet (13 s) | →; opens on Sam's phone | "I've checked on her"; then **N** (the dot): her nurse sees he checked on her | "Two days with no check-in, and Sam is texted automatically: no health details, just 'look in on her'. He taps that he did." | Partner, mother | Solution matching |
| 4 Low mood (15 s) | →; opens on Nurse Priya | Maya's row reads "Low mood 4 days"; "Ask Sam to check on her", Send (it reads "Texted Sam"); then **S** (the dot): it shows on Sam's phone | "She's checking in, but low four days running. Her nurse sees it and, because Maya said her nurse can text Sam, asks him to check on her. The nurse decides what it means." | Nurse, partner, mother | Solution matching, creativity |

Back to the slides: "Her circle catches what she can't say. Now the person who decides: her nurse."

## Part 3: Her nurse (beats 5 to 7, 42 s)

Follows the slide "Live demo 3 of 3 · Her nurse".

| Beat (time) | Press | Tap | Say | Helps | Criterion |
|---|---|---|---|---|---|
| 5 Who first (15 s) | →; opens on Nurse Priya | Open Maya at the top of "Needs you now"; "Right now" shows bleeding needs her; her photo is just below, under "Her days" | "Her nurse sees who needs her first: Maya's answers, her photo against the card, that she tapped call, and one next step. The nurse decides." | Nurse | Solution matching, presentation |
| 6 Ask (12 s) | →; opens on Maya's phone | Type a question, Send; click **Nurse Priya** in the bar (the dot): "Message her", type a reply, Send; click **Maya's phone**: it shows there | "Anything else goes to her own nurse, who answers her herself, not a search engine." | Mother, nurse | Presentation |
| 7 Set-up (15 s) | →; opens on Nurse Priya | Fill her name, birth date, birth type and a partner's phone, "Add her", finish on "Ready" | "And it all starts at discharge: one short form, a QR code for her phone, nothing to install. Under a minute." | Nurse, mother | Feasibility |

Back to the slides: "That form is the whole install. Here's how it gets into hospitals." (Leads into feasibility.)

Total: 40 + 28 + 42 = 110 seconds.

## How the beats connect

- Going 1 → 2 → 3 → 4 → 5 with → carries her live answers from beat 1 and the photo she sent in beat 2 through to the nurse in beat 5. Beats 3 and 4 play their own prepared days (two quiet days to day 12; then four low days) and set her live data aside meanwhile; beat 5 brings it back on day 9.
- If she did not finish beat 2 live (no report that says call her care team), beat 5 loads its prepared report instead: the same large clot, measured at 63 mm, without her photo.
- Pressing a beat's number restarts that beat from its script; jumping to 1, 2, 6 or 7 drops anything set aside.
- Beat 4's scene: Maya shares her mood with nobody in her circle, so nothing is texted by itself; Sam is the one person she turned "My nurse can text Sam" on for. Her nurse's text has no health details: "Hi Sam, Nurse Priya here. Maya could use a check-in today."

## What is real and what is a stand-in

Real, running in the browser:
- The daily check-in and the bleeding, headache and incision checks, decided by fixed rules in code.
- Measuring a clot or pad from a photo taken beside the printed card, on the phone; she confirms or changes the value.
- The printed card (`card/bleeding-card-letter.pdf`), real-size outlines.
- Live sync between the three views, the nurse's list sorted by urgency, the circle nudges (automatic after two quiet days, or the nurse's "Ask Sam to check on her").

Stand-ins:
- Texts to Sam and the nurse's messages: shown in the app, nothing is sent.
- All data lives in this browser. With a phone joined (the copy online, or `npm run phone`), a relay passes the demo between laptop and phone; online it is kept in a Redis store until nobody has used the demo room for a day. No hospital record.
- The photo is measured on the phone. On the copy online, a photo she chooses to send (**Send with photo**) goes to the Redis store with the report and stays there until the room expires; nothing is uploaded when she sends without the photo, or on `npm run dev` and `npm run phone`.
- The sample photos on the laptop replace a camera (or use your phone: [Photo on a real phone](#photo-on-a-real-phone)).
- The people, phone numbers and history are made up.

## Putting it online

From your own copy of the project, with the Vercel CLI (`npm i -g vercel`). The repository does not need to be connected to Vercel.

1. `vercel login`, then `vercel link` in the project folder (create a new project when it asks).
2. Add the free Redis store: `vercel install upstash` (Redis, free plan, connect it to this project), or the project's **Storage** tab in the Vercel dashboard → Upstash for Redis → Connect. Keep the default prefix: `vercel env ls` must list `KV_REST_API_URL` and `KV_REST_API_TOKEN` for Production.
3. `vercel deploy --prod`. It prints the public address (use that one: preview addresses ask for a Vercel login).
4. Check: `<address>/api/relay` shows `{"relay":"vela","shared":true}`. `false` means the store's variables are missing: add them, then deploy again. Then open `<address>/demo/phone` and scan its code with a phone on mobile data.

## Photo on a real phone

Beat 2 can use your own phone and the printed card (`card/bleeding-card-letter.pdf`, printed at 100%) instead of the sample photos.

**First choice: the copy online.** Open its public address on the laptop ([Putting it online](#putting-it-online)). Any network works for both, mobile data included.

**Fallback, no internet:** run it on the laptop. Laptop and phone must then reach each other: guest Wi-Fi often blocks that, so **put the laptop on the phone's hotspot**.

```sh
npm run phone
open http://localhost:5173/
```

Either way:

1. On the stage, press **Phone** in the top bar and scan its QR code with the phone's camera. The phone opens Maya's bleeding check at the photo step; the panel says "Phone connected" and the button gets a green dot. Press **Phone** again to close it. (`/demo/phone` shows the same panel on its own.) Do this before the audience is in: online, a demo takes one phone, the first to scan the code, and the panel then hides the code. To use a different phone, press **Let another phone in** on the panel and scan the code with it; the phone that held the demo is then out (it says "Another phone is already in this demo") until it scans the code again while the demo is free.
2. Run the demo as usual. A reset or a beat on the laptop moves the phone too: beat 2 puts it on the photo step, and the stage's copy of Maya's phone shows "On the phone" instead of the sample photos. Online, the phone keeps its place across resets and beats: no need to scan again.
3. In beat 2, put the card beside something red, tap **Take a photo** on the phone, then **Send with photo**, **Looks right**, **Neither**. The report and photo show on the nurse screen (**N**) within a second or two, and beat 5 carries them on.

If it does not connect:
- The phone says "Not connected to the demo": its check still works, but nothing reaches the laptop. Online: scan the code on the laptop again (a demo room nobody used for a day ends; the laptop then starts a new one, with a new code). With `npm run phone`: check that both are on the hotspot, that it is still running, and that the address under the QR code is the hotspot's (tap another address on the page if there are several).
- The phone says "Another phone is already in this demo": online, another phone took the demo's one seat. Press **Let another phone in** on the laptop's panel, then scan its code again.
- The panel says "Sharing is not set up on this copy": the Redis store is missing (step 2 of [Putting it online](#putting-it-online)). Use a sample photo for now.
- The panel says "The demo server is not answering": the laptop has lost the internet (online) or `npm run phone` stopped.
- macOS may ask to allow incoming connections for Node (`npm run phone` only): allow them.
- Out of time: under "On the phone" on the stage's Maya, click **Use a sample photo** and do beat 2 on the laptop as in the table above.

## If something fails on stage

- No camera or a bad photo: tap a sample photo under the button (laptop only), or "No card? Answer by hand".
- A view is on the wrong screen: press the beat's number to restart that beat.
- Anything odd: **R** twice, then the number of the beat you were on (her live answers are then replaced by the beat's script).
- The stage shows the wrong screen: **Esc** for the beat's first screen, or press the screen's name in the bar. **A** shows all three at once.
- Late in the day Maya's home says "Check-in overdue" instead of due (it follows the real clock). Start works the same; say "her check-in is due".
- On the nurse, the top of the panel (right now, what happened, next step) fits at projector size; "Her days" and Messages are a short scroll below (Messages moves up while her question waits).

## Honest answers for questions

- **Is it a medical device?** Measuring from a photo would likely need a medical-device licence in Canada before real use (our reading of Health Canada's software guidance: likely Class II; an inference, not a ruling).
- **How accurate is the photo measurement?** Unproven on real photos. It works on our test photos; close to a cut-off it shows the higher of the two steps and names the lower one, and she confirms or changes every value.
- **Who set the cut-offs?** The bleeding thresholds and warning signs come from the Ontario PCMCH postpartum sheet. The questionnaire wording, the 911 routing for some signs and the pad cut-offs are team drafts that need a clinician to sign off.
- **Does the app diagnose?** No. Fixed published rules sort what she reports; a nurse decides care.
- **Privacy?** Someone she adds to her circle starts with everything off, and she turns on what they get. The contact the nurse adds at set-up gets only the "she's gone quiet" text. Texts to the circle carry no health details. A photo is measured on her phone and reaches the nurse only if she chooses "Send with photo".
