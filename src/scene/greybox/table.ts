import { Group } from 'three'
import { DESK_TOP_Y } from '../layout'
import type { GreyboxMaterials } from '../materials'
import { box } from './primitives'

const WIDTH = 1.6
const DEPTH = 0.7
const THICKNESS = 0.04
const LEG = 0.05

/** Table with its surface at DESK_TOP_Y, centred on the local origin. */
export function createTable(name: string, m: GreyboxMaterials): Group {
  const table = new Group()
  table.name = name
  table.add(
    box(`${name}_TOP`, [WIDTH, THICKNESS, DEPTH], [0, DESK_TOP_Y - THICKNESS / 2, 0], m.furniture),
  )

  const legHeight = DESK_TOP_Y - THICKNESS
  const x = WIDTH / 2 - LEG
  const z = DEPTH / 2 - LEG
  for (const [index, [sx, sz]] of [[-1, -1], [1, -1], [-1, 1], [1, 1]].entries()) {
    table.add(
      box(`${name}_LEG_${index + 1}`, [LEG, legHeight, LEG], [sx * x, legHeight / 2, sz * z], m.metal),
    )
  }
  return table
}
