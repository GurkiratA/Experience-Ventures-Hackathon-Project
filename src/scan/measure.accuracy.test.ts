import { measurePhoto } from './measure'
import { clotStepFor, padFillFor } from './steps'
import { clotScene, padScene, TABLES } from './testing/scenes'
import { type Camera, LIGHTS, type Light, renderScene } from './testing/synth'

/**
 * Accuracy on generated photos across tilt, turn, distance, light, noise and blur.
 * These are drawn pictures, not real photos: accuracy on real photos is not yet
 * proven. The summary is printed so it can be quoted.
 */

const CAMERAS: Camera[] = [
  { tilt: 0, roll: 0 },
  { tilt: 20, roll: 35 },
  { tilt: 35, roll: -20 },
  { tilt: 28, roll: 90, fill: 0.78 },
]
const LIGHT_LIST: Light[] = [LIGHTS.daylight, LIGHTS.dim, LIGHTS.warmLamp, LIGHTS.coolShade, LIGHTS.sideLight]
const TABLE_LIST = Object.values(TABLES)

test('clot width and pad share stay close to the truth across conditions', () => {
  const gaveUp: string[] = []
  const clotErrors: number[] = []
  let clotSteps = 0
  let clotFailed = 0
  let clotUnsure = 0
  const clotSizes = [8, 13, 20, 30, 36, 48, 57, 70]
  clotSizes.forEach((mm, i) => {
    for (const k of [0, 1]) {
      const n = i * 2 + k
      const shot = renderScene(
        clotScene(
          mm,
          {
            camera: CAMERAS[n % CAMERAS.length]!,
            light: LIGHT_LIST[n % LIGHT_LIST.length]!,
            table: TABLE_LIST[n % TABLE_LIST.length]!,
            noise: 2 + (n % 3) * 2,
            blur: n % 2,
            seed: 100 + n,
          },
          { squash: 0.55 + (n % 4) * 0.12, seed: 200 + n },
        ),
      )
      const r = measurePhoto(shot.image)
      if (r.status === 'failed') {
        clotFailed++
        gaveUp.push(`clot ${mm} mm, camera ${n % CAMERAS.length}: ${r.problem}`)
        continue
      }
      if (r.reading.kind !== 'clot') throw new Error(`clot ${mm} mm read as a pad`)
      if (r.status === 'unsure') clotUnsure++
      clotErrors.push(r.reading.longestMm - mm)
      if (r.reading.step === clotStepFor(mm)) clotSteps++
    }
  })

  const padErrors: number[] = []
  let padFills = 0
  let padFailed = 0
  const shares = [0.06, 0.15, 0.3, 0.45, 0.75, 0.9]
  shares.forEach((share, i) => {
    const shot = renderScene(
      padScene(
        share,
        {
          camera: CAMERAS[i % CAMERAS.length]!,
          light: LIGHT_LIST[(i + 2) % LIGHT_LIST.length]!,
          table: TABLE_LIST[i % TABLE_LIST.length]!,
          noise: 2 + (i % 3) * 2,
          blur: i % 2,
          seed: 300 + i,
        },
        { turn: -8 + i * 4, seed: 400 + i },
      ),
    )
    const r = measurePhoto(shot.image)
    if (r.status === 'failed') {
      padFailed++
      gaveUp.push(`pad ${share}, camera ${i % CAMERAS.length}: ${r.problem}`)
      return
    }
    if (r.reading.kind !== 'pad') throw new Error(`pad ${share} read as a clot`)
    padErrors.push(r.reading.share - shot.truth.share!)
    if (r.reading.fill === padFillFor(shot.truth.share!)) padFills++
  })

  const abs = (xs: number[]) => xs.map(Math.abs)
  const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length
  const clotMean = mean(abs(clotErrors))
  const clotMax = Math.max(...abs(clotErrors))
  const padMean = mean(abs(padErrors))
  const padMax = Math.max(...abs(padErrors))
  console.log(
    [
      `scan accuracy on generated photos:`,
      `clots: ${clotErrors.length}/${clotSizes.length * 2} measured (${clotUnsure} near a step edge, ${clotFailed} gave up),`,
      `longest width error mean ${clotMean.toFixed(2)} mm, max ${clotMax.toFixed(2)} mm, mean bias ${mean(clotErrors).toFixed(2)} mm,`,
      `card step right ${clotSteps}/${clotErrors.length};`,
      `pads: ${padErrors.length}/${shares.length} measured (${padFailed} gave up),`,
      `stained share error mean ${(padMean * 100).toFixed(1)} points, max ${(padMax * 100).toFixed(1)} points,`,
      `pad picture right ${padFills}/${padErrors.length}.`,
      gaveUp.length ? `Gave up on: ${gaveUp.join('; ')}` : '',
    ].join(' '),
  )

  // Giving up is allowed only as "no card" (the card too small in the photo to find), never a wrong value.
  expect(gaveUp.every((g) => g.endsWith('no-card'))).toBe(true)
  expect(clotFailed).toBeLessThanOrEqual(2)
  expect(padFailed).toBeLessThanOrEqual(1)
  expect(clotMean).toBeLessThan(0.8)
  expect(clotMax).toBeLessThan(1.6)
  expect(clotSteps).toBe(clotErrors.length)
  expect(padMean).toBeLessThan(0.02)
  expect(padMax).toBeLessThan(0.045)
  expect(padFills).toBe(padErrors.length)
}, 180_000)
