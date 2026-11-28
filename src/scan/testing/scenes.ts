import { type ClotObject, LIGHTS, type PadObject, type Scene } from './synth'

/** Table colours that a white pad and the card stand out from: grey-blue towel, warm grey, sage. */
export const TABLES = {
  towel: [120, 130, 150],
  warmGrey: [150, 135, 120],
  sage: [90, 110, 95],
} satisfies Record<string, [number, number, number]>

export function clotScene(longestMm: number, overrides: Partial<Scene> = {}, clot: Partial<ClotObject> = {}): Scene {
  return {
    width: 1000,
    height: 750,
    camera: { tilt: 20, roll: 8 },
    light: LIGHTS.daylight,
    object: { kind: 'clot', at: { x: 185 + longestMm / 2, y: 50 }, longestMm, squash: 0.75, seed: 11, ...clot },
    table: TABLES.towel,
    noise: 3,
    blur: 1,
    seed: 5,
    ...overrides,
  }
}

export function padScene(share: number, overrides: Partial<Scene> = {}, pad: Partial<PadObject> = {}): Scene {
  return {
    width: 1300,
    height: 975,
    camera: { tilt: 20, roll: 8 },
    light: LIGHTS.daylight,
    object: { kind: 'pad', at: { x: 210, y: 52 }, length: 230, width: 72, turn: 4, share, seed: 7, ...pad },
    table: TABLES.towel,
    noise: 3,
    blur: 1,
    seed: 5,
    ...overrides,
  }
}
