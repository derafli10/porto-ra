import { Group } from 'three'
import { MESH, SERVER_LED_PREFIX } from '../contracts'
import type { GreyboxMaterials } from '../materials'
import { box } from './primitives'

const RACK_HEIGHT = 1.8
const RACK_WIDTH = 0.6
const RACK_DEPTH = 0.5
const POST = 0.03

interface RackUnit {
  name: string
  height: number
  /** Centre height in world metres. */
  y: number
  width: number
  leds: number
}

/** LED-bearing units sit in the band the K3 focus shot can see. */
const UNITS: readonly RackUnit[] = [
  { name: 'RACK_SWITCH', height: 0.045, y: 1.52, width: 0.5, leds: 6 },
  { name: 'RACK_MINI_PC_1', height: 0.06, y: 1.36, width: 0.34, leds: 2 },
  { name: 'RACK_MINI_PC_2', height: 0.06, y: 1.2, width: 0.34, leds: 2 },
  { name: 'RACK_SBC_SHELF', height: 0.05, y: 1.05, width: 0.46, leds: 4 },
  { name: 'RACK_STORAGE', height: 0.24, y: 0.72, width: 0.44, leds: 2 },
  { name: 'RACK_UPS', height: 0.2, y: 0.24, width: 0.5, leds: 0 },
]

export function createWestServer(m: GreyboxMaterials): Group {
  const zone = new Group()
  zone.name = 'ZONE_WEST'

  const rack = new Group()
  rack.name = MESH.serverRack
  rack.position.y = RACK_HEIGHT / 2
  zone.add(rack)

  const x = RACK_WIDTH / 2 - POST / 2
  const z = RACK_DEPTH / 2 - POST / 2
  for (const [index, [sx, sz]] of [[-1, -1], [1, -1], [-1, 1], [1, 1]].entries()) {
    rack.add(box(`RACK_POST_${index + 1}`, [POST, RACK_HEIGHT, POST], [sx * x, 0, sz * z], m.metal))
  }
  for (const [name, sign] of [['RACK_TOP', 1], ['RACK_BOTTOM', -1]] as const) {
    rack.add(
      box(name, [RACK_WIDTH, POST, RACK_DEPTH], [0, sign * (RACK_HEIGHT / 2 - POST / 2), 0], m.metal),
    )
  }

  let ledIndex = 0
  for (const unit of UNITS) {
    const y = unit.y - RACK_HEIGHT / 2
    const depth = 0.36
    const shelfY = y - unit.height / 2 - 0.005
    rack.add(
      box(`${unit.name}_SHELF`, [RACK_WIDTH - POST * 2, 0.01, RACK_DEPTH - POST], [0, shelfY, 0], m.metal),
      box(unit.name, [unit.width, unit.height, depth], [0, y, 0.03], m.prop),
    )
    for (let i = 0; i < unit.leds; i += 1) {
      ledIndex += 1
      const name = `${SERVER_LED_PREFIX}${String(ledIndex).padStart(2, '0')}`
      const ledX = unit.width / 2 - 0.03 - i * 0.03
      const material = i % 3 === 2 ? m.ledBlue : m.ledGreen
      rack.add(box(name, [0.012, 0.012, 0.006], [ledX, y, 0.03 + depth / 2 + 0.003], material))
    }
  }
  return zone
}
