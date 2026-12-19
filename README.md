<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/vela-logo-night.svg">
    <img src="brand/vela-logo.svg" alt="Vela" width="220">
  </picture>
</p>

<h3 align="center">Postpartum care that doesn't stop at the hospital door.</h3>

<p align="center">
  🏆 <strong>Qualified for the Experience Ventures National Hackathon in Calgary</strong><br>
  Built at the Experience Ventures Hackathon, Conestoga College, Kitchener (November 2026)
</p>

---

## The problem

When a new mother goes home from hospital, she is on her own until her six-week follow-up, with a sheet of discharge instructions and a phone number. A few days later something changes: more bleeding, a headache that won't go away. Is it normal? Does she need help? Who should she call? Her nurse can't see any of it unless she reaches out.

## What Vela does

Vela is a postpartum check-in web app plus a printed bleeding card, built around three people:

| | |
|---|---|
| **The mother measures, she doesn't guess.** | A one-tap daily check-in covers the warning-sign areas. For signs that are hard to judge, she holds the printed card (a real-size egg outline and pad pictures) next to the real thing, or takes a photo beside it. Her answer is compared with Ontario's published PCMCH postpartum warning-sign thresholds. Signs that mean 911 interrupt everything, right away. |
| **The nurse sees who needs her first.** | A screen sorted by urgency, with each mother's week of check-ins, tonight's report and the next step: call, book a visit or send her in. |
| **Her circle catches what she misses.** | People she chooses (a partner, parents, friends) get a short nudge when she goes quiet. They get a task, never her health details, and mood is shared only if she allows it. |

**The rules it keeps:** software measures and routes, and a nurse makes every clinical decision. No AI talks to the mother or triages her. All data is fictional. This is a hackathon prototype, not for clinical use.

## Under the hood

- **React 19 + TypeScript (strict) + Vite**, with Tailwind CSS v4 and a day and night theme for 3 a.m. check-ins
- **On-device photo measuring**: clot size and pad soak are measured from a photo taken beside the printed card, with no upload
- **Live phone link**: a real phone joins the projector demo over any network through a small relay on Vercel and Redis
- **A projector stage** that tells the story in seven one-click beats across the mother's phone, her partner's phone and the nurse's screen
- **Tested**: Vitest unit tests, Playwright end-to-end tests, and CI on every pull request

## More detail

- What it does and the rules it keeps: [PRODUCT.md](PRODUCT.md)
- The look (plum and apricot): [DESIGN.md](DESIGN.md)
- The demo story: [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) and the presenter's script in [DEMO.md](DEMO.md)
- How the app is built: [ARCHITECTURE.md](ARCHITECTURE.md)
- The printed bleeding card: [card/README.md](card/README.md)

## Run it

Needs Node 22 (see `.nvmrc`).

```sh
npm install
npm run dev
```

Open the printed URL (usually http://localhost:5173):

- `/` opens the projector stage clean on beat 1 (then the address is `/demo`, which keeps your place on reload): one screen at a time (Maya's phone, Sam's phone or Nurse Priya's screen, or all three side by side), with seven one-click story beats in three parts (the mother, her circle, her nurse) and every control in one bar at the top. The presenter's script and keys are in [DEMO.md](DEMO.md).
- `/mother`, `/nurse` and `/circle` are the three views on their own (also under **Views** on the stage). Open them in separate tabs of one browser; a change in one appears in the others.
- `/gallery` shows every shared component.

Add `?theme=night` or `?theme=day` to any page to force a theme.

### On a phone (to photograph the printed card)

The copy put online on Vercel joins the laptop and a phone on any network: [DEMO.md](DEMO.md#putting-it-online). Without internet, `npm run phone` (stop `npm run dev` first) serves the demo on the local network and joins the laptop and a phone into one demo: press **Phone** in the stage's top bar (or open `/demo/phone`) and scan its QR code. Steps and what to do if it does not connect: [DEMO.md](DEMO.md#photo-on-a-real-phone).

## Test and build

```sh
npm run lint         # ESLint
npm run typecheck    # TypeScript, strict
npm test             # Vitest unit tests
npm run build        # production build into dist/
npm run test:e2e     # Playwright smoke test (first time: npx playwright install chromium)
npm run check        # lint, typecheck, test and build in one go
```

CI runs all of these on every pull request (`.github/workflows/ci.yml`).

## License

[MIT](LICENSE)
