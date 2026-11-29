# Design direction

**Plum and apricot.** Premium baby-tech calm, grown up. Soft, rounded, roomy, with one clear next step on every screen. Not a clinical portal, not a pastel baby app, not a game.

Product truth and rules live in [PRODUCT.md](PRODUCT.md). This file covers how it looks.

## Principles

1. **Calm, never cute.** Muted colour, soft shapes, plenty of space. No pink nursery, no storks, no confetti, no streaks.
2. **One job per screen.** The mother's phone shows one question or one result at a time, with one primary action. No sources, no quoted rules, no text explaining how the product works.
3. **Severity by weight, not alarm.** Okay, not sure and not okay are told apart by colour *and* label *and* fill. Colour is never the only signal.
4. **Red means one thing.** Red appears only for "contact your care team now" and "call 911". Nowhere else, ever. When it appears, it breaks the calm completely.
5. **One hand, half awake.** Big tap targets (at least 56px, answer tiles at least 100px, sharing the screen under the question), one question per card, plain words, night mode after dark.

## Colour

### Day

| Token | Hex | Use |
|---|---|---|
| `ground` | `#F1EDF2` | App background (misty lilac-grey) |
| `card` | `#FFFFFF` | Cards, inputs |
| `plum` | `#3B2340` | Text, primary buttons, care-team sheet, "not okay" |
| `muted` | `#6B5D70` | Secondary text |
| `line` | `#E2D9E4` | Dividers, borders, empty states |
| `apricot` | `#F4B88A` | "Not sure", gentle attention |
| `sage` | `#9DBF98` | "Okay", done |
| `urgent` | `#D6392F` | Contact care team now, 911. Reserved. |

### Night (after dark)

Dim, warm, low blue light, so a 3 a.m. check-in doesn't fully wake her or the baby.

| Token | Hex |
|---|---|
| `ground` | `#1A1420` |
| `card` | `#251C2B` |
| `ink` (text) | `#EADFD6` |
| `muted` | `#A3949F` |
| `sheet` | `#120D16` |
| `apricot` | `#D9A174` |
| `sage` | `#8FA88B` |
| `urgent` | `#E5544A` |

## Type

- **Headings:** [Gabarito](https://fonts.google.com/specimen/Gabarito), 600. Rounded and friendly without being childish.
- **Body and UI:** [Onest](https://fonts.google.com/specimen/Onest), 400/500/600. Clear at small sizes.
- Scale: 30 / 24 / 19 / 16 / 14 / 12px. Body never below 16px for the mother; 14px allowed on the nurse screen.
- Sentence case everywhere. No all-caps labels.

## Shape and depth

- Radius: 28px cards and sheets, 20px tiles, 14px buttons, full round for avatars and status dots.
- Shadow: soft and plum-tinted, e.g. `0 12px 32px -12px rgba(59, 35, 64, .18)`. No hard or offset shadows.
- Spacing: 4px base; 16 / 24px gutters on phone.

## Key patterns

- **Check-in card:** today's check-in on her home, to do, overdue (apricot) or done, with her last seven days as status dots and one Start button. The check-in itself is one question per screen under a segmented progress bar.
- **Week bar:** six segments for six weeks, filled in plum. A progress marker, not a score.
- **Status dots:** sage = okay, apricot = not sure, plum = not okay, hollow ring = missed, red = contact now. The same dots appear on her phone, in the nurse's list, and in history.
- **Care-team sheet:** plum, pinned at the bottom, avatars in apricot and sage.
- **Urgent screen:** full red takeover with one white button ("Call 911" or "Call your care team"). A headline and one sentence saying what she told us; never a diagnosis, never a quoted rule.

## Surfaces

- **Mother (phone, 390px):** the lead surface; everything above applies.
- **Nurse (laptop):** same palette, denser. Plum side rail, list sorted by urgency, status dots for history, actions to call, book a visit, or send her in.
- **Circle (SMS):** plain text, a short nudge, never health details.

## Avoid

Teal or blue patient-portal look, lavender femtech gradients, baby pink, emoji as icons, progress rings and badges, red used for anything but urgent.
