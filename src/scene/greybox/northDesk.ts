import { Group, Mesh, TorusGeometry } from 'three'
import { MESH } from '../contracts'
import { DESK_TOP_Y, MONITOR_CENTER_Y } from '../layout'
import type { GreyboxMaterials } from '../materials'
import { box, cylinder, plane } from './primitives'
import { createTable } from './table'

const SCREEN_SIZE = [0.6, 0.34] as const
const HOUSING_SIZE = [0.63, 0.37, 0.03] as const
const HOUSING_Z = -0.02

const MAT_THICKNESS = 0.003
const MAT_TOP = DESK_TOP_Y + MAT_THICKNESS

export function createNorthDesk(m: GreyboxMaterials): Group {
  const zone = new Group()
  zone.name = 'ZONE_NORTH'
  zone.add(createTable('MAIN_DESK', m), createMonitor(m), createLamp(m))

  zone.add(
    box('DESK_MAT', [0.8, MAT_THICKNESS, 0.26], [0, DESK_TOP_Y + MAT_THICKNESS / 2, 0.19], m.metal),
    box('KEYBOARD', [0.44, 0.025, 0.14], [0, MAT_TOP + 0.0125, 0.2], m.device),
    box('MOUSE', [0.06, 0.03, 0.1], [0.32, MAT_TOP + 0.015, 0.2], m.device),
    cylinder('MUG', 0.04, 0.095, [0.52, DESK_TOP_Y + 0.0475, 0.05], m.prop),
  )
  const handle = new Mesh(new TorusGeometry(0.028, 0.006, 8, 20), m.prop)
  handle.name = 'MUG_HANDLE'
  handle.position.set(0.565, DESK_TOP_Y + 0.0475, 0.05)
  zone.add(handle)
  return zone
}

function createMonitor(m: GreyboxMaterials): Group {
  const monitor = new Group()
  monitor.name = 'MONITOR'
  const footHeight = 0.015
  const footTop = DESK_TOP_Y + footHeight
  // Rises from the foot to a mount just below the housing's centre, flush with its back.
  const columnHeight = MONITOR_CENTER_Y - 0.06 - footTop
  const columnDepth = 0.03
  const columnZ = HOUSING_Z - HOUSING_SIZE[2] / 2 - columnDepth / 2
  monitor.add(
    plane(MESH.monitorScreen, SCREEN_SIZE, [0, MONITOR_CENTER_Y, 0], m.monitorScreen),
    box('MONITOR_BODY', HOUSING_SIZE, [0, MONITOR_CENTER_Y, HOUSING_Z], m.device),
    box(
      'MONITOR_COLUMN',
      [0.05, columnHeight, columnDepth],
      [0, footTop + columnHeight / 2, columnZ],
      m.metal,
    ),
    box('MONITOR_FOOT', [0.28, footHeight, 0.2], [0, DESK_TOP_Y + footHeight / 2, columnZ], m.metal),
  )
  return monitor
}

/** Head position matches the lamp PointLight in lighting.ts. */
function createLamp(m: GreyboxMaterials): Group {
  const lamp = new Group()
  lamp.name = 'DESK_LAMP'
  lamp.position.set(-0.62, DESK_TOP_Y, 0)
  lamp.add(
    cylinder('LAMP_BASE', 0.07, 0.015, [0, 0.0075, 0], m.metal),
    cylinder('LAMP_STEM', 0.01, 0.5, [0, 0.26, 0], m.metal),
    box('LAMP_HEAD', [0.2, 0.02, 0.06], [0.08, 0.51, 0], m.metal),
  )
  return lamp
}
