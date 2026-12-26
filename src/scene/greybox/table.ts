import { Group } from 'three'
import type { GreyboxMaterials } from '../materials'
import { box } from './primitives'

/** Working height of both desks, from PRD 01. */
export const DESK_TOP = 0.75

const WIDTH = 1.6
const DEPTH = 0.7
const THICKNESS = 0.04
const LEG = 0.05

/** Table with its surface at DESK_TOP, centred on the local origin. */
export function createTable(name: string, m: GreyboxMaterials): Group {
  const table = new Group()
  table.name = name
  table.add(
    box(`${name}_TOP`, [WIDTH, THICKNESS, DEPTH], [0, DESK_TOP - THICKNESS / 2, 0], m.furniture),
  )

  const legHeight = DESK_TOP - THICKNESS
  const x = WIDTH / 2 - LEG
  const z = DEPTH / 2 - LEG
  for (const [index, [sx, sz]] of [[-1, -1], [1, -1], [-1, 1], [1, 1]].entries()) {
    table.add(
      box(`${name}_LEG_${index + 1}`, [LEG, legHeight, LEG], [sx * x, legHeight / 2, sz * z], m.metal),
    )
  }
  return table
}
