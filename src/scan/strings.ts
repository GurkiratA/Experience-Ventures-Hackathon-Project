import type { ClotSize, PadFill } from '@/domain'
import type { ScanProblem } from './measure'

/**
 * Every word on the mother's photo screens. Plain and short: "measured", "about",
 * never "detect" and never a diagnosis. No millilitres; sizes are the card's steps.
 */
const clotLike: Record<ClotSize, string> = {
  none: 'no clot',
  pea: 'a pea',
  grape: 'a grape',
  loonie: 'a loonie',
  'egg-or-bigger': 'an egg',
}

const padFill: Record<PadFill, string> = {
  light: 'light',
  medium: 'medium',
  soaked: 'soaked',
}

const problem: Record<ScanProblem, string> = {
  'no-card': 'I can’t see the card',
  nothing: 'I can’t see a clot or pad',
  'cut-off': 'Part of it is cut off',
  'on-white': 'Put it on something darker, not white',
  unclear: 'I can’t measure this',
}

export const scanStrings = {
  takeQuestion: 'Put the card beside it. Take a photo.',
  howToPicture: 'A pad or a clot beside the card',
  takePhoto: 'Take a photo',
  byHand: 'No card? Answer by hand',
  samples: 'Sample photos',
  openFailed: (code: string) => `Could not open this photo. Please try again. (${code})`,

  measuring: 'Measuring',
  yourPhoto: 'Your photo',

  clotResult: (size: ClotSize, biggerThanEgg: boolean) =>
    biggerThanEgg ? 'Clot: bigger than an egg' : `Clot: about the size of ${clotLike[size]}`,
  padResult: (fill: PadFill) => `Pad: ${padFill[fill]}`,
  measuredPhoto: (result: string) => `Your photo, measured. ${result}`,

  photoChoice: 'Your photo',
  sendWith: 'Send with photo',
  sendWithout: 'Send without photo',
  looksRight: 'Looks right',
  change: 'Change',

  problem,
  retake: 'Retake',
  answerByHand: 'Answer by hand',
} as const
