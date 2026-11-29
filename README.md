# Vela

Experience Ventures Hackathon entry: a postpartum check-in web app plus a printed bleeding card. Fictional data only; not for clinical use.

- What it does and the rules it keeps: [PRODUCT.md](PRODUCT.md)
- The look (plum and apricot): [DESIGN.md](DESIGN.md)
- The demo story: [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md)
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

Phone and laptop on the same Wi-Fi; stop `npm run dev` first (Vite runs one dev server per project):

```sh
npm run phone
```

Open the `Network:` URL it prints for the Wi-Fi (on a Mac, the line ending in `en0`), followed by `/mother/bleeding`, on the phone (for example `http://192.168.1.20:5173/mother/bleeding`), put the printed card (`card/bleeding-card-letter.pdf`, printed at 100%) beside the clot or pad and take the photo. The phone keeps its own copy of the demo data: what you do there does not reach the laptop's nurse screen. If the phone cannot connect, allow incoming connections for Node in the laptop's firewall.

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
