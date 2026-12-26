import { Group } from 'three'
import { MESH } from '../contracts'
import type { GreyboxMaterials } from '../materials'
import { box, cylinder, plane } from './primitives'
import { createTable, DESK_TOP } from './table'

/** Eye height, for the same reason as the main monitor: the rig has no pitch. */
const UNIT_Y = 1.25
const UNIT_SIZE = [0.22, 0.16, 0.08] as const
const SHELF_TOP = UNIT_Y - UNIT_SIZE[1] / 2
const OLED_SIZE = [0.08, 0.05] as const

export function createEastBench(m: GreyboxMaterials): Group {
  const zone = new Group()
  zone.name = 'ZONE_EAST'
  zone.add(createTable('HARDWARE_BENCH', m), createInstrumentShelf(m), createStm32Unit(m))

  zone.add(
    box('BREADBOARD', [0.17, 0.012, 0.06], [0.08, DESK_TOP + 0.006, 0.18], m.prop),
    box('DEV_BOARD', [0.07, 0.01, 0.05], [-0.1, DESK_TOP + 0.005, 0.18], m.pcb),
    box('MULTIMETER', [0.08, 0.035, 0.16], [0.42, DESK_TOP + 0.0175, 0.14], m.device),
    cylinder('SOLDER_SPOOL', 0.035, 0.05, [-0.45, DESK_TOP + 0.025, 0.12], m.metal),
  )
  return zone
}

function createInstrumentShelf(m: GreyboxMaterials): Group {
  const shelf = new Group()
  shelf.name = 'INSTRUMENT_SHELF'
  const board = 0.02
  const postHeight = SHELF_TOP - board - DESK_TOP
  const postY = DESK_TOP + postHeight / 2
  const scopeY = SHELF_TOP + 0.09
  shelf.add(
    box('SHELF_BOARD', [1.2, board, 0.26], [0, SHELF_TOP - board / 2, -0.04], m.furniture),
    box('SHELF_POST_LEFT', [0.03, postHeight, 0.22], [-0.57, postY, -0.04], m.metal),
    box('SHELF_POST_RIGHT', [0.03, postHeight, 0.22], [0.57, postY, -0.04], m.metal),
    box('OSCILLOSCOPE', [0.32, 0.18, 0.14], [-0.36, scopeY, -0.05], m.device),
    plane('OSCILLOSCOPE_SCREEN', [0.17, 0.12], [-0.42, scopeY, 0.022], m.instrumentScreen),
    box('BENCH_SUPPLY', [0.18, 0.14, 0.18], [0.4, SHELF_TOP + 0.07, -0.05], m.prop),
  )
  return shelf
}

/** Smart Health & Workspace Monitor: the hero prop of this zone. */
function createStm32Unit(m: GreyboxMaterials): Group {
  const unit = new Group()
  unit.name = MESH.stm32Monitor
  unit.position.y = UNIT_Y
  const front = UNIT_SIZE[2] / 2
  unit.add(
    box('STM32_ENCLOSURE', UNIT_SIZE, [0, 0, 0], m.prop),
    box('STM32_FACEPLATE', [0.2, 0.14, 0.004], [0, 0, front + 0.002], m.device),
    plane(MESH.healthOledScreen, OLED_SIZE, [-0.035, 0.02, front + 0.006], m.oledScreen),
    box('STM32_BOARD', [0.05, 0.05, 0.004], [0.055, 0.02, front + 0.006], m.pcb),
    box('STM32_SENSOR', [0.03, 0.02, 0.01], [0.055, -0.04, front + 0.009], m.metal),
  )
  for (let i = 0; i < 3; i += 1) {
    unit.add(
      box(`STM32_BUTTON_${i + 1}`, [0.014, 0.014, 0.006], [-0.065 + i * 0.03, -0.04, front + 0.007], m.prop),
    )
  }
  return unit
}
