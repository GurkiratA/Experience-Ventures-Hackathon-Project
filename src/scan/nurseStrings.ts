/**
 * Words for the nurse's view of a measured bleeding photo (NurseBleedingMeasure.tsx).
 * Plain words: "measured", "about". Never "detect", never a diagnosis; the nurse decides.
 */
export const nurseMeasureStrings = {
  /** Screen-reader name for the whole block. */
  region: 'How her bleeding answers were found',
  title: { clot: 'Her clot against the card', pad: 'Her pad against the card' },
  origin: {
    photo: 'Measured from photo, confirmed by her',
    changed: (step: string) => `Measured from photo, changed by her to ${step}`,
    hand: 'Picked by hand from the card',
  },
  photoNotSent: 'Photo not sent',
  longest: (mm: number) => `Longest width about ${mm} mm`,
  stained: (percent: number) => `about ${percent}% stained`,
  /** The photo was too close to a step edge to be sure: the two steps either side, lower first. */
  closeTo: (lower: string, higher: string) => `Close to the ${lower}/${higher} line`,
  hers: 'Hers',
  herAnswer: 'Her answer',
  measured: 'Measured',
  theLine: 'The line',
  /** The card's outlines, named as drawn (the egg outline stands for "egg or bigger"). */
  outline: { pea: 'Pea', grape: 'Grape', loonie: 'Loonie', 'egg-or-bigger': 'Egg' },
  noClot: 'No clot',
  photoAlt: {
    clot: (mm: number) => `Her photo of a clot beside the bleeding card, with its measured outline and its longest width, about ${mm} mm, drawn on it`,
    pad: (percent: number) => `Her photo of her pad beside the bleeding card, with the pad and its stain outlined, about ${percent}% stained`,
  },
  /** Spoken description of the clot scale, read in place of the drawing. */
  scale: {
    intro: 'The card outlines at true relative size:',
    step: (name: string, mm: number) => `${name} ${mm} mm`,
    line: 'the egg is the published line',
    answer: (name: string) => `Her answer: ${name}.`,
    hers: (mm: number, beside: string) => `Her clot's measured outline, longest width about ${mm} mm, drawn beside ${beside}.`,
  },
  padPictures: 'The card pad pictures, not real size',
} as const
