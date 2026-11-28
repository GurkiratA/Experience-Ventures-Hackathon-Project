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

- `/` picks a view and holds the demo controls (next day, reset, day or night).
- `/mother`, `/nurse` and `/circle` are the three views. Open them in separate tabs; a change in one appears in the others.
- `/demo` shows all three side by side for a projector.
- `/gallery` shows every shared component.

Add `?theme=night` or `?theme=day` to any page to force a theme.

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
