# Project context

Experience Ventures Hackathon, Conestoga College, November 2026. Read this before building anything.

## The challenge

Help new mothers get through the first six weeks after hospital discharge: recognise a concern, communicate it, and reach the right support. Judged on problem fit, sustainability, feasibility, presentation, Q&A, plus a creativity bonus. Five-minute pitch (problem, solution, live demo) and five minutes of questions. Prototype uses fictional patient data only.

Source files in this repo: `Hackathon Day 1.pptx`, `Evaluation Criteria.xlsx`, `challenge-intro.md`.

## What we are building

Vela: a postpartum check-in app plus a printed card.

Three moves, one per person in the problem:

1. **The mother measures, she does not guess.** A short guided daily check-in, one tap per question, so she never has to judge "is this normal?" herself. For signs that are hard to judge she uses a printed card: a real-size egg outline for clots, pad pictures, and "when did you put it on?". This bleeding card is the headline feature. Headache and incision (after a C-section) are three-tap checks; fever is a check-in question.
2. **The nurse sees the whole picture.** A nurse screen sorted by urgency, with the mother's check-in history and tonight's report. The nurse can call, book a visit, or send her in.
3. **Her circle catches what she misses.** People she chooses (partner, parents, friends, volunteers) are nudged when she misses check-ins or keeps reporting low mood. The nurse can nudge them with a short fixed text ("Can you look in on Maya today?"), never a task.

Also: a "recent birth" summary she can show ER triage.

## Rules that must hold

- Software measures and routes. A nurse makes every clinical decision. No AI talks to the mother or triages her.
- Thresholds come from Ontario's PCMCH postpartum warning-sign sheet (March 2026): a maxi pad soaked within an hour, or a clot larger than an egg, means contact the care team now. Fainting or a racing heart with heavy bleeding means call 911, shown immediately.
- The app measures a photo of the clot or pad taken beside the card, on the phone with no upload, and falls back to matching by hand against the printed card. Measuring from a photo would likely need a medical-device licence in Canada before real use: Health Canada's software guidance excludes only software "not intended to acquire, process or analyze a medical image", and the team's earlier research reads this as likely Class II (an inference, not a ruling), so the prototype says so honestly.
- She chooses her circle and what it sees. Helpers get a short nudge, not her health details. Mood is shared with her circle only if she allows it, and is never described as a diagnosis.
- Say "measure the published rule", never "detect hemorrhage".
- Fictional data only. The patient in the demo is "Maya", day 9 after a C-section.

## Demo story

Maya reports bleeding with the card, then a headache in three taps. The nurse screen shows her report with her history. She then misses two check-ins and her partner gets a text. A run of low-mood check-ins produces a gentle note to her circle and a flag for the nurse.

Build for real: daily check-in, bleeding and headache flows, nurse screen, partner text. Stand-ins are fine for real SMS, hospital record integration, and enrolment at discharge.

## Reference material

These are private Claude artifacts owned by Nonit; ask for access.

- Pitch deck: https://claude.ai/artifact/24U4eVZynbm9dC4fuPYhjj
- Research brief (problem, existing solutions, gaps, adoption barriers): https://claude.ai/artifact/7y3oScQVFoGHpFUdkgZqW1
- System map (roles, flow, what a nurse can delegate): https://claude.ai/artifact/PXqt8RYusfgwXQUvHrwHsD
- Bleeding card concept (card layout, phone steps, rule logic): https://claude.ai/artifact/CciuPLfuJrNU9se2PHrUjA

## Still open

- Team name.
- Card print cost, and the share of check-ins that get flagged (pilot assumption).
- Check any statistic against its source before it goes on a slide; some come from US or UK studies.
