# Bleeding card

The printed card that goes in the discharge bag. It is 148 x 105 mm (A6, postcard size) and printed on both sides.

- **Front: clots.** Real-size outlines of a pea, a grape, a loonie and a large egg. The egg is the line: "This size or bigger: contact your care team now."
- **Back: bleeding on a pad.** Pictures of a light, a medium and a soaked pad, a one-hour clock, and "When did you put it on?" with three answers: less than 1 hour, 1 to 2 hours, longer.
- **Both sides** carry the published lines from the Ontario PCMCH postpartum warning-sign sheet (March 2026), in the wording of `PROJECT_CONTEXT.md`:
  - "Contact your care team now": a maxi pad soaked within an hour, or a clot larger than an egg.
  - "Call 911": fainted, nearly fainted, or heart racing, with heavy bleeding.
- A blank line for the care team's phone number on both sides. (The back had a QR-code placeholder until 2026-11-29; it was removed, and the three time answers now fill that space.)
- **Scan marks** in all four corners of both sides: a 6 mm ink square with a 4 mm white square and a 2 mm ink square inside, centred 4.5 mm in from each corner edge. They give a photo of a clot or pad lying beside the card its scale and tilt, so the app can measure it. Their size and place must match `SCAN_MARK` in `src/scan/cardGeometry.ts` (`src/scan/cardGeometry.test.ts` checks).
- A card printed before 2026-11-28 has no scan marks: reprint it for photo measuring. Matching a clot or pad by hand still works with an old card.

| File | What it is |
|---|---|
| `bleeding-card.html` | The source: HTML and print CSS, every length in millimetres. No build step, no external requests. |
| `bleeding-card-letter.pdf` | The print file: US Letter, page 1 = two fronts, page 2 = two backs, with crop marks. |
| `fonts/` | Gabarito and Onest, embedded so the card looks the same offline, with their open font licences. |

## How to print

1. Print `bleeding-card-letter.pdf` (or open `bleeding-card.html` in Chrome or Edge and print it).
2. Paper: US Letter. Card stock is best if your printer takes it.
3. Scale: **100% / Actual size**. Turn off "Fit to page", "Shrink oversized pages" and anything similar. A scaled print makes the shapes the wrong size.
4. Two-sided: **flip on long edge**. Each sheet makes two cards, front and back.
5. Cut on the crop marks (the short lines in the margins). The scan marks sit 1.5 mm inside every cut and everything else at least 4.3 mm inside, so a cut that is off by a millimetre is fine.

Black and white is fine. Everything that carries meaning is a line, a pattern, a picture or a word; colour (plum, red rings, a green check) is only a second signal. The smallest text is 9 pt.

## How to check scale

Check before you hand the card to anyone. If any check fails, the print was scaled: reprint at 100%.

1. **The 100 mm bar** in the top margin of page 1 must measure 100 mm with a ruler.
2. **The ruler on the card** (top of the front) must measure 50 mm from 0 to 50.
3. **The loonie**: a real loonie must sit just inside the circle, touching the line all round.

Every outline's size is the **inside edge of its line**: the clot is compared with what is inside the line.

## Sizes used, and why

| Outline | Inside size | Why |
|---|---|---|
| Pea | 9 mm across | An everyday small size. Our choice, not from the rule. |
| Grape | 20 x 24 mm | An everyday medium size. Our choice, not from the rule. |
| Loonie | 26.5 mm across | The loonie's diameter. It doubles as the scale check because a loonie is easy to find in Canada. |
| Egg | 57 x 44 mm, lying on its side | A large egg, as the brief specifies: a common size, neither the smallest nor the largest sold. The published rule names an egg without giving a size. A bigger outline would raise the line and a smaller one would lower it, so a clinician should confirm this size. |

The pads are plain diagrams, not real size. The stain areas show light, medium and soaked from edge to edge. They are not a blood volume, and the card never estimates one.

## Words

The card uses the same words as the app:

- Clot sizes: pea, grape, loonie, egg or bigger. ("None" is the app's answer when there is no clot; there is nothing to draw for it.)
- Pads: light, medium, soaked.
- Time on pad: less than 1 hour, 1 to 2 hours, longer.

The card measures against the published rule. It never names a diagnosis, never estimates blood volume, and never says "detect".

## What a clinician must sign off before real use

This is a hackathon prototype. Before it goes in a real discharge bag, a clinician must approve:

1. **The wording of both published lines**, checked word for word against the current PCMCH sheet.
2. **"This size or bigger" at the egg.** The rule says "larger than an egg". The card treats a clot that fills the outline as at the line, which is slightly more cautious at the boundary.
3. **The egg size** (57 x 44 mm) and the pea and grape sizes.
4. **"Small clots in the first days are common."** Is it true for this population, and are "small" and "first days" clear enough?
5. **What is missing.** The PCMCH sheet, as summarised in our research, also points to urgent care or the emergency department after the care team, and says "If your symptoms feel severe or you feel unsafe, call 911". Neither is on the card. Should either be added (for example "If you can't reach them, go to emergency")?
6. **The pad pictures and time answers.** Do "soaked" and "less than 1 hour" together read as the line?
7. **Plain language, and translation** for families who read little English. The pictures are meant to work alone; test that with real patients.
8. **The care team phone number**: who fills it in.

## How the PDF was made and checked

The PDF is the HTML printed at 100% by headless Chrome:

```sh
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new \
  --no-pdf-header-footer --virtual-time-budget=5000 \
  --print-to-pdf=card/bleeding-card-letter.pdf "file://$PWD/card/bleeding-card.html"
```

`--virtual-time-budget` gives the embedded fonts time to load; without it the PDF can come out with no text. Chrome sometimes stays open after it prints "bytes written"; stop it then. Afterwards, `pdffonts card/bleeding-card-letter.pdf` should list Onest and Gabarito.

Measured on 2026-11-28:

- **On the page** (Chrome, CSS millimetres at 100%), inside edge of each line: pea 9.00, grape 20.00 x 24.00, loonie 26.50, egg 57.00 x 43.99 mm. Page 215.9 x 279.4 mm.
- **In the PDF** (612 x 792 pt, exactly US Letter; areas rasterised at 1200 dpi): pea 9.00, grape 20.00 x 24.00, loonie 26.50, egg 56.98 x 43.98 mm. Card ruler 0 to 50 = 50.01 mm. Margin bar 99.99 mm.
- **Scan marks, in the PDF** (2026-11-28, 1200 dpi, every corner of all four cards on the two pages): 5.99 to 6.01 mm outside, 4.00 mm white, 1.99 to 2.01 mm centre; centres 139.00 mm apart across and 96.00 mm down. At least 1.06 mm of white between each mark and the nearest other ink.
- Nothing is clipped at the crop marks: the scan marks sit 1.5 mm inside the trim, and all other printed ink 4.3 mm or more inside it, on every side of both faces.
- Checked in colour and in greyscale, and with a simulated halftone (cheap black-and-white printer).
- **Checked from pixels again on 2026-11-29** with `node scripts/scan-samples/check-card-pdf.mjs` (needs poppler's `pdftoppm`): it rasterises this PDF at 1200 dpi and measures, from each card's own crop marks, the scan marks, the clot outlines, the card ruler and the 100 mm bar against `src/scan/cardGeometry.ts`. Every check was within 0.01 mm. Run it again whenever the card changes.
- **Photo measuring on phone-like pictures of this PDF**: `node scripts/scan-samples/phone-photos.mjs` lays the rasterised card on wood, a bedsheet, tile or a towel and photographs it at an angle, in warm, dim or shaded light, with blur, noise and JPEG. After changing the card, regenerate the PDF and run it with `--card` to re-cut the card faces it uses.
- **Not checked: a real paper print.** Print one and run the three scale checks above before use.
