import { Group, Mesh, TorusGeometry } from 'three'
import { MESH } from '../contracts'
import type { GreyboxMaterials } from '../materials'
import { box, cylinder, plane } from './primitives'
import { createTable, DESK_TOP } from './table'

/**
 * The camera rig has no pitch and looks along y = 1.25, so the screen is centred
 * there. At desk height it would sit entirely outside the K0 frame.
 */
const SCREEN_Y = 1.25
const SCREEN_SIZE = [0.6, 0.34] as const

export function createNorthDesk(m: GreyboxMaterials): Group {
  const zone = new Group()
  zone.name = 'ZONE_NORTH'
  zone.add(createTable('MAIN_DESK', m), createMonitor(m), createLamp(m))

  zone.add(
    box('KEYBOARD', [0.44, 0.025, 0.14], [0, DESK_TOP + 0.0125, 0.2], m.device),
    box('MOUSE', [0.06, 0.03, 0.1], [0.32, DESK_TOP + 0.015, 0.2], m.device),
    cylinder('MUG', 0.04, 0.095, [0.52, DESK_TOP + 0.0475, 0.05], m.prop),
  )
  const handle = new Mesh(new TorusGeometry(0.028, 0.006, 8, 20), m.prop)
  handle.name = 'MUG_HANDLE'
  handle.position.set(0.565, DESK_TOP + 0.0475, 0.05)
  zone.add(handle)
  return zone
}

function createMonitor(m: GreyboxMaterials): Group {
  const monitor = new Group()
  monitor.name = 'MONITOR'
  const columnHeight = SCREEN_Y - DESK_TOP
  monitor.add(
    plane(MESH.monitorScreen, SCREEN_SIZE, [0, SCREEN_Y, 0], m.monitorScreen),
    box('MONITOR_BODY', [0.63, 0.37, 0.03], [0, SCREEN_Y, -0.02], m.device),
    box('MONITOR_COLUMN', [0.05, columnHeight, 0.03], [0, DESK_TOP + columnHeight / 2, -0.05], m.metal),
    box('MONITOR_FOOT', [0.28, 0.015, 0.2], [0, DESK_TOP + 0.0075, -0.05], m.metal),
  )
  return monitor
}

/** Head position matches the lamp PointLight in lighting.ts. */
function createLamp(m: GreyboxMaterials): Group {
  const lamp = new Group()
  lamp.name = 'DESK_LAMP'
  lamp.position.set(-0.62, DESK_TOP, 0)
  lamp.add(
    cylinder('LAMP_BASE', 0.07, 0.015, [0, 0.0075, 0], m.metal),
    cylinder('LAMP_STEM', 0.01, 0.5, [0, 0.26, 0], m.metal),
    box('LAMP_HEAD', [0.2, 0.02, 0.06], [0.08, 0.51, 0], m.metal),
  )
  return lamp
}
