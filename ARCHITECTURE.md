# Architecture

Vela is a postpartum check-in web app plus a printed bleeding card. This file covers how the web app is built. What the product does and the rules it must keep are in [PRODUCT.md](PRODUCT.md), the look is in [DESIGN.md](DESIGN.md), and the demo story is in [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md).

## Stack and why

| Choice | Why |
|---|---|
| Vite + React 19 + TypeScript (strict) | Fast to build and to demo. Runs entirely in the browser, so it works offline on stage. No server-side rendering is needed. |
| React Router | Three views (mother, nurse, circle) plus presenter pages, each a route. |
| Tailwind CSS v4 | `DESIGN.md` tokens live once, as CSS variables in `src/ui/theme.css`. Night mode swaps the variables, not the classes. |
| Gabarito + Onest, bundled through @fontsource | The fonts ship with the app, so a bad venue wifi cannot break the type. |
| lucide-react | One icon set. Every answer shows an icon as well as a word. |
| Vitest + Testing Library, Playwright | Unit tests for rules, store and components; one browser smoke test across the three views. |
| ESLint, `tsc`, GitHub Actions | `.github/workflows/ci.yml` runs lint, typecheck, unit tests, build and the smoke test on every pull request. |

There is no backend, database, hosting or text-message provider yet. The on-device store stands in for all of them (see [What is real](#what-is-real-and-what-is-a-stand-in)).

## Folders and who owns them

One feature area per folder. A feature area changes only its own folder. A change to a shared folder goes through the foundation owner, because every area depends on it.

| Folder | Owner | Holds |
|---|---|---|
| `src/domain/` | Foundation | Types and the fixed vocabulary. No logic. |
| `src/rules/` | Foundation | Pure functions from answers to outcomes; thresholds as data next to their source. |
| `src/data/` | Foundation | The store contract, the on-device store, the demo clock, seed data, read helpers, React hooks. |
| `src/ui/` | Foundation | Theme tokens and the shared components from `DESIGN.md`. |
| `src/lib/` | Foundation | Date and time formatting helpers. |
| `src/app/` | Foundation | Routes, projector stage (`/demo`, opened clean on beat 1 from `/`), product name. |
| `src/mother/` | Mother feature area | `/mother`: guided daily check-in, bleeding, headache and incision checks, result and urgent screens, ER summary, opening splash. |
| `src/nurse/` | Nurse feature area | `/nurse`: urgency list, her week and what happened, the next step, her messages and circle (folded cards), set-up of a new mother. |
| `src/circle/` | Circle feature area | `/circle`: texts and the latest nudge for one circle member. `/mother/circle`: her circle and her choices for each person. The nudge rules and the one text sender. |
| `src/messages/` | Nurse feature area | `/mother/ask`: "Ask your nurse" on her phone, and the message thread both ends share. |
| `src/scan/` | Mother and nurse feature areas | Measures a photo of a clot or pad taken beside the card, on the device. On the copy online, a photo she chooses to send goes to the phone link's relay store with her report until the demo room expires; nothing is uploaded when she sends without it, or on the local copies. Card geometry (`cardGeometry.ts`) must match the scan marks printed on the card (`card/README.md`). The mother's capture screens (`phone/`) and the nurse's view of the measured photo. |
| `src/phone-link/` | Foundation | `npm run phone` and the copy online (`--mode hosted`) only: joins a phone to the laptop's demo. A relay passes store snapshots between browsers and merges concurrent changes (`relayMerge.ts`): in the Vite dev server on the local network (`server/relayPlugin.ts`), or online in `api/relay.ts` (`server/hostedRelay.ts`; rooms in Redis, `server/redisRoomStore.ts`, each opened by the laptop's key and taking one phone), which browsers poll (`hostedTransport.ts`); `relayClient.ts` connects a browser's store to either without changing the store; the phone link panel (QR code, phone status; the stage's **Phone** button opens it), the phone's connection line, and "On the phone" in place of the sample photos on the stage's Maya while a phone is connected in the bleeding beat (`presence.ts`). `npm run dev` and plain builds have no relay. |
| `brand/` | Shared with the card | Vela logo files. The card worker commits the same files; do not edit them. |
| `card/` | Card feature area | The printed bleeding card. |

Each feature folder starts with a placeholder screen that already uses the shared pieces and reads from the store. Replace it; keep the export name (`MotherHome`, `NurseHome`, `CircleHome`) or update `src/app/App.tsx`.

Words shown to people live in one `strings.ts` per area (`src/mother/strings.ts`, `src/nurse/strings.ts`, `src/circle/strings.ts`, `src/app/strings.ts`). Words for the fixed vocabulary ("Fine", "Soaked", "Egg or bigger") live once in `src/ui/strings.ts`, typed so a missing label is a type error. There is no translation library yet; these files are where one would plug in.

Imports go downwards only: `domain` ← `lib` ← `rules` ← `data` ← `ui` ← feature folders and `app`. `ui` does not import `rules` or `data`.

## The fixed vocabulary

`src/domain/vocabulary.ts` holds every answer the screens and the printed card share. Change a value there and the card must change with it.

- Check-in: fine, not sure, not fine; plus missed when a day passes with no answer.
- Clot size: none, pea, grape, loonie, egg or bigger.
- Pad: light, medium, soaked. Time on the pad: less than 1 hour, 1 to 2 hours, longer.
- Right now: fainted or nearly fainted, heart racing, neither.
- Headache: yes, no, not sure (twice), then helped, didn't help, haven't tried.
- Incision: yes, no, not sure (three times).
- Daily check-in: feeling (good, low or worried, very sad or anxious); bleeding (getting lighter, about the same, heavier or clots); new pain (none, headache, strong belly pain); incision (looks fine, something's off); fever (no, 38°C or higher, chills or very unwell, not sure); right now (chest pain, hard to breathe, thoughts of harm, I feel unsafe, none of these).
- Outcome: okay, not sure, contact your care team now, call 911.
- Status dot: okay (sage), not sure (apricot), not okay (plum), missed (hollow ring), urgent (red). `StatusDot` in `src/ui` is the only way to draw one.

## The store contract

`src/data/store.ts` defines `Store`. Screens read and write through it and nothing else.

- **Read**: `getSnapshot()` returns an immutable snapshot (mothers, nurses, circle, check-ins, reports, nurse actions, circle texts, "Ask your nurse" messages, demo clock). `subscribe(listener)` fires when the data changes in this tab or another. The hooks `useSnapshot()`, `useStore()`, `useNow()`, `useToday()` and `useDemoControls()` in `src/data/hooks.ts` wrap this for React.
- **Write**: `submitCheckIn`, `recordMissedCheckIn`, `submitBleedingReport`, `submitHeadacheReport`, `submitIncisionReport`, `recordCallTapped`, `recordCheckInCallTapped`, `addNurseAction`, `addMother`, `setCardHandedOver`, `sendNurseMessage`, `markNurseMessagesRead`, `nudgeCircle`, `sendCircleMessage`, `acknowledgeCircleMessage`, `updateCircleConsent`, `addCircleMember`, `removeCircleMember`. Every write is async and returns the saved row, so a networked store fits the same shape.
- **Rules run inside the store.** A report is saved with the outcome the rules gave, so the nurse sees exactly what the mother was shown. A guided check-in is saved with her answers and its result, and its status (fine, not sure, not fine) summarises that result. A check-in or missed day also sends any circle texts her consent allows. In the app those texts go through the circle area's one sender (`TextSender` in `src/circle/sender.ts`): `src/main.tsx` creates the store with `writesCircleTexts: false` and wraps it with `withCircleTexts()`, which sends nudges, her nurse's nudges and welcome texts after each write is saved.
- **Reads per person**: `src/data/selectors.ts` has the shared read helpers. The mother view reads `latestNurseActionForMother()`: the newest nurse action carrying a `noteToMother`, the only nurse words she sees (`note` is nurse-only). The circle view reads `messagesForMember()` and `latestNudgeForMember()`, which hold only what was addressed to that one person, never her answers. "Ask your nurse" reads `nurseThreadFor()`.
- **Errors** name the row: `localStore: mother "x" not found`, `localStore: <mother> has not allowed her nurse to text anyone in her circle`.

### The on-device store

`createLocalStore()` in `src/data/localStore.ts` keeps the whole snapshot in `localStorage` (key `pcm.store.v1`). After each write it posts on a `BroadcastChannel` (`pcm.store`), and other tabs on the same device re-read and re-render. So a mother tab and a nurse tab, or the three frames on `/demo`, stay in step live. Each write re-reads storage first, applies the change and saves the whole snapshot. If two tabs write at the same moment, the last write wins, which is fine for one presenter.

### Demo clock and presenter controls

All time goes through `now()` in `src/data/clock.ts`: the real time plus a whole number of days the presenter has moved forward. Screens use `useNow()` and `useToday()`, never `new Date()`.

`DemoControls` (only on the on-device store, `useDemoControls()`):

- `advanceDay()` closes today. If Maya did not check in, the day is recorded as missed and her circle is texted if her consent allows. The other mothers give a fixed daily answer from the seed, so the nurse list stays on Maya's story. Then the clock moves forward one day.
- `reset()` restores the seed and sets the clock back to day 9. Every open view, in any tab or `/demo` frame, then goes back to its first screen with fresh screen state and no answers in progress (`src/app/followReset.ts`).
- `loadScene(id)` loads the start of one beat of the live demo (`src/data/scenes.ts`). A scene is the story so far replayed through the real store calls on a private in-memory copy of the app's store (`src/app/appStore.ts`), then saved in one write and stamped `snapshot.scene`. Every open view then opens the screen that beat starts on (`src/app/beats.ts`), the same way it follows a reset. Moving on from beat 1 to 2, or 2 to 5 (through her circle's beats 3 and 4, which set her live data aside in `snapshot.carried` and hand it back), keeps the live data when it already shows the next beat's start, so her real answers and the photo she sent carry over.

Reset and scenes are on `/demo` (next day is in the presenter panel on `/circle`, key P); `/` loads beat 1's scene and opens `/demo`. The stage shows one screen at a time, the one each beat opens on (`src/app/beats.ts`), or all three side by side. One bar at the top holds the seven numbered beats after their three parts (the mother, her circle, her nurse), the screen switcher, the plain views, day or night and reset; a dot on a screen's button marks something that reached it while off the stage (`src/app/screenNews.ts`). The keys are the arrows or a clicker's Page Up and Page Down for previous and next beat, 1 to 7 for a beat, M, S and N for one screen, A for all three, Esc for the beat's first screen, R twice to reset. Keys work while a frame has focus. In the frames, call buttons record the tap without opening the laptop's dialler (`src/app/stageFrame.ts`).

### Seed data

`src/data/seed.ts`, all fictional and dated from the moment of reset:

- Maya R., day 9 after a C-section, discharged on day 3. Her check-ins run from discharge to yesterday; today is open. Partner Sam is nudged if she goes quiet and sees her mood notes. Her nurse may text her mother Nadia, but Nadia is not texted when Maya goes quiet.
- Nurse Priya reads check-ins by 9 a.m.
- Five other mothers (Rosa, Lena, Aisha, Jo, Grace), so the nurse list has an order to show.

## The rules

`src/rules/` holds pure functions. Each threshold is data next to its source (`src/rules/sources.ts`). No function returns a diagnosis, and no wording says "detect".

| Rule | Outcome | Source |
|---|---|---|
| Pad soaked in less than 1 hour | Contact your care team now | PCMCH patient sheet, March 2026: "soaking a maxi pad within an hour" |
| Clot egg or bigger | Contact your care team now | PCMCH: "passing blood clots larger than an egg". The card's largest outline is the egg and cannot tell an egg-sized clot from a larger one, so this answer meets the line. |
| Fainted, nearly fainted or heart racing, with heavy bleeding (either line above) | Call 911 | PROJECT_CONTEXT.md, applying the PCMCH line "If your symptoms feel severe or you feel unsafe, call 911" |
| Fainted, nearly fainted or heart racing, without heavy bleeding | Contact your care team now | PCMCH lists it as its own warning sign |
| Clot about a loonie; pad soaked in 1 to 2 hours; medium pad in less than 1 hour | Not sure (a nurse looks; no urgent screen) | Team draft from the bleeding card concept. Not a published threshold. |
| Headache sudden or very bad, worse than usual or different from usual | Contact your care team now | PCMCH headache sign |
| Vision changed suddenly (blurred, spots, flashing lights) | Contact your care team now | PCMCH vision sign |
| Headache not helped by Tylenol or Advil | Contact your care team now | PCMCH headache sign: "not improve with over-the-counter pain medicines" |
| Any headache answer "not sure" | Not sure | Team routing: she cannot measure it, so a nurse looks |
| Check-in: feels unsafe right now | Call 911 | PCMCH: "If your symptoms feel severe or you feel unsafe, call 911" |
| Check-in: chest pain, hard to breathe or thoughts of harm, right now | Call 911 | Team draft: PCMCH lists these as contact-now signs; 911 routing follows AWHONN POST-BIRTH. Needs clinician sign-off |
| Check-in: very sad or anxious; strong or worsening belly pain; fever of 38°C or higher; chills or feeling very unwell | Contact your care team now | PCMCH signs |
| Check-in: low or worried; not sure about a fever; a single check it sent her to but she did not finish | Not sure | Team draft (`team-check-in-draft`) |
| Incision red, swollen or warm; leaking or opening | Contact your care team now | Team draft: the sheet has no incision item; follows AWHONN POST-BIRTH and the Canada.ca guide. Needs clinician sign-off |
| Incision pain getting worse | Contact your care team now | PCMCH belly-pain sign ("gets worse when the area is touched or pressed") |
| Any incision answer "not sure" | Not sure | Team draft |
| 2 missed check-ins in a row | Text people she marked "nudge if quiet"; nurse sees "quiet" | Team routing (demo story). Pilot assumption, not a clinical threshold: `NUDGE_SETTINGS` in `src/circle/nudges.ts` |
| 3 low check-ins in a row (not sure or not fine; missed days skipped) | Gentle note only to people she lets see mood; nurse always sees the run | Team routing (demo story). Pilot assumption, not a clinical threshold: `NUDGE_SETTINGS` in `src/circle/nudges.ts` |

The PCMCH sheet has no 911 line for headache alone. Verbatim PCMCH wording is in `PCMCH_QUOTES`, beside the rules; the mother's screens do not quote it.

`buildNurseQueue()` (`src/rules/queue.ts`) orders the nurse list. Most urgent first: call 911, contact now, low run, not fine today, report to look at, quiet, not sure today, no check-in yet, fine. A report stays at the top until the nurse records an action against it. The row's dot is the more severe of her open report and today's check-in.

Every threshold and boundary has a unit test (`src/rules/*.test.ts`), including all 150 bleeding answer combinations. All rules need clinical sign-off before any real use.

## Design system

`src/ui/theme.css` holds the day tokens on `:root` and the night tokens on `[data-theme="night"]`, mapped to Tailwind names (`bg-ground`, `text-ink`, `bg-urgent`, `rounded-card`, `min-h-tap` ...). Tokens marked "derived" fill gaps in `DESIGN.md`, for example a lighter night plum so the "not okay" dot stays visible. `src/ui/theme.test.ts` checks every text pairing against WCAG AA in both themes.

`ThemeProvider` resolves auto mode to night from 19:00 to 07:00. A choice made on the stage reaches other tabs and the `/demo` frames. `?theme=day|night|auto` forces a mode for one page.

Shared pieces: `Button`, `AnswerTile` (dot + icon + word), `Card`, `CareTeamSheet`, `StatusDot` / `StatusChip`, `WeekBar`, `UrgentTakeover`, `ClotSizeGlyph`, `Logo`. Mother-facing controls are at least 56 px tall; answer tiles are at least 100 px and share the height under the question. Red appears only in the urgent dot and the urgent takeover. `/gallery` shows every piece in every state.

## Routes

| Route | What |
|---|---|
| `/` | Starts the demo clean on beat 1 and opens `/demo`. |
| `/mother` | Mother's phone (Maya). `?mother=<id>` for another mother. |
| `/mother/checkin` | Her daily check-in, one question per screen. An answer that needs measuring goes into `/mother/bleeding`, `/mother/headache` or `/mother/incision` and comes back. |
| `/nurse` | Nurse screen (Priya). `/nurse/add` sets up a new mother. |
| `/mother/circle` | Her circle: add or remove people and choose what each one hears. `?mother=<id>` for another mother. |
| `/mother/ask` | "Ask your nurse": her messages with her nurse and a call button for anything urgent. `?mother=<id>` for another mother. |
| `/m/<code>` | Her own link from set-up; opens `/mother?mother=<id>`. |
| `/circle` | Partner's phone (Sam): a plain text thread and the latest nudge with "I've checked on her" (`/circle/help`). `?member=<id>` for another circle member. Press P for presenter controls (hidden in `/demo` frames). |
| `/phone` | The phone entry: opens Maya's bleeding check at the photo step (`/mother/bleeding`) and, with `npm run phone` or online (`?room=` from the QR code), joins the phone to the laptop's demo. |
| `/demo/phone` | Phone link panel: QR code and address for `/phone`, and whether a phone is connected. |
| `/demo` | Projector stage: mother, partner or nurse, one at a time or all three side by side. Each screen is the real route in a frame, so they talk only through the store, as separate devices would. |
| `/gallery` | Component gallery. |

## What is real and what is a stand-in

| Real in this prototype | Stand-in |
|---|---|
| Rules and outcomes, with sources | Clinical sign-off on the rules |
| Store contract and live sync between tabs (and, with `npm run phone` or the copy online, between the laptop and a phone) | Server and database (localStorage on each device; the phone link's relay keeps the shared copy in the dev server's memory, or online in Redis until nobody has used the demo room for a day) |
| Circle consent honoured on every text | Real text messages: `createStoreSender` writes texts to the store, so they appear on Sam's screen only |
| Demo clock for missed days | A server job that marks missed days at midnight |
| Fictional seed data | Enrolment at discharge, hospital records, sign-in |

## Path to real use

1. **Hosted Postgres in a Canadian region**, with row-level access rules: a mother reads only her rows, a nurse only her assigned mothers, a circle member only texts addressed to them. Add a hosted `Store` implementation beside `localStore.ts`; screens do not change. `subscribe()` maps to the database's realtime feed, and the rules run on the server, so the saved outcome cannot be altered by a client.
2. **Sign-in** for each role (mother, nurse, circle member) to feed those access rules. The demo controls are left out of the hosted store.
3. **A text-message provider** sends circle texts by implementing `TextSender` (`src/circle/sender.ts`) in place of the store stand-in. `CircleMessage` rows become the outbox; replies ("she's okay, just sleeping") come back as rows.
4. **Hospital record integration** for enrolment at discharge (birth date, birth type, assigned nurse) and to send the nurse's actions back to the chart.
5. **Clinical sign-off** of every rule in `src/rules/`, and translation of each area's `strings.ts`.
