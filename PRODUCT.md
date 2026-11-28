# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated: Vite + React web app. Mother view designed at phone width, nurse view at laptop width. Chosen for fastest live demo on a projector within a two-day hackathon.

## Users

- **The mother (primary).** Days 1–42 after hospital discharge, at home, one hand holding a newborn, sleep-deprived, often checking in at night. Job: say how she is, measure a hard-to-judge sign (bleeding, headache) against a published rule, and reach the right person.
- **The postpartum nurse.** Follows many discharged mothers at once. Job: see who needs attention first, with history, and act (call, book a visit, send her in).
- **Her circle.** Partner, parents, friends, volunteers she chooses. Job: notice when she goes quiet and check on her when Vela or her nurse sends a short nudge.

## Product Purpose

Close the gap between discharge and the six-week follow-up: help a mother recognise a concern, communicate it, and reach the right support. Success is a concern measured, routed and acted on by a nurse, not just information read.

## Positioning

The mother measures, she does not guess: a printed card with a real-size egg outline and pad pictures turns the PCMCH warning-sign thresholds into something she can hold against the real thing. Software measures and routes; a nurse makes every clinical decision. Her chosen circle is the third safety net.

## Operating Context

- Daily guided check-in: one tap per question, five questions (six after a C-section) covering the PCMCH warning-sign areas; the rules work out what is normal and who needs to know.
- Printed bleeding card used beside the phone, often in a bathroom.
- Headache and incision (C-section) checks, three taps each.
- Nurse screen sorted by urgency; tonight's report; history per mother.
- Circle nudged by text after missed check-ins or a run of low mood (only if she allows mood sharing).
- "Recent birth" summary she can show ER triage.

## Capabilities and Constraints

- Thresholds from Ontario PCMCH postpartum warning-sign sheet (March 2026): pad soaked within an hour, or a clot larger than an egg, means contact the care team now. Fainting or racing heart with heavy bleeding means call 911, shown immediately.
- No AI talks to the mother or triages her. Copy says "measure the published rule", never "detect hemorrhage".
- The app measures a photo of the clot or pad taken beside the card, on the phone with no upload; she confirms or changes the value, and can always match by hand instead. Measuring from a photo would likely need a medical-device licence in Canada before real use: Health Canada's software guidance excludes only software "not intended to acquire, process or analyze a medical image", and the team's earlier research reads this as likely Class II (an inference, not a ruling), so the prototype says so honestly.
- Helpers get a short nudge, not health details. Mood is never described as a diagnosis.
- Stand-ins acceptable for real SMS, hospital record integration, and discharge enrolment.
- Undecided: team name, card print cost, share of check-ins flagged.

## Brand Commitments

Name: Vela. Logo: the sails mark, in `brand/` (shared by the app and the printed card).

## Evidence on Hand

- Challenge brief: `Challenge Details - Closing the Postpartum Care Gap.pdf`, `challenge-intro.md`, `Hackathon Day 1.pptx`, `Evaluation Criteria.xlsx`.
- Fictional demo patient only: "Maya", day 9 after a C-section.
- No real testimonials, pilot data or partner hospitals. Do not fabricate them. Some statistics come from US/UK studies; verify before use.

## Product Principles

1. Measure, don't guess: every hard judgement becomes a comparison against a published rule.
2. A nurse decides: the product never sounds like a clinician or a diagnosis.
3. Urgent is unmistakable: 911-level signs interrupt everything, immediately.
4. Her choice, her circle: she controls who is nudged and what they see.
5. One hand, half awake: every mother-facing step works one-handed at 3 a.m.

## Accessibility & Inclusion

Health literacy and language barriers are in scope per the brief. Large touch targets, plain language, readable at night in low light, colour never the only urgency signal. Must not feel clinical-cold, baby-pink cutesy, or gamified (no streaks, badges or confetti).
