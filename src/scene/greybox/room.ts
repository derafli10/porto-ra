import { Group } from 'three'
import type { GreyboxMaterials } from '../materials'
import { box, cylinder, plane } from './primitives'

const WEST = -2
const EAST = 2
const NORTH = -1.75
const SOUTH = 1.9
const HEIGHT = 2.6

/** Shell plus the chair. Walls are single-sided and face inward. */
export function createRoom(m: GreyboxMaterials): Group {
  const room = new Group()
  room.name = 'ROOM'

  const width = EAST - WEST
  const depth = SOUTH - NORTH
  const midZ = (NORTH + SOUTH) / 2
  const midY = HEIGHT / 2

  const floor = plane('ROOM_FLOOR', [width, depth], [0, 0, midZ], m.floor)
  floor.rotation.x = -Math.PI / 2
  const ceiling = plane('ROOM_CEILING', [width, depth], [0, HEIGHT, midZ], m.ceiling)
  ceiling.rotation.x = Math.PI / 2
  const north = plane('ROOM_WALL_NORTH', [width, HEIGHT], [0, midY, NORTH], m.wall)
  const south = plane('ROOM_WALL_SOUTH', [width, HEIGHT], [0, midY, SOUTH], m.wall)
  south.rotation.y = Math.PI
  const west = plane('ROOM_WALL_WEST', [depth, HEIGHT], [WEST, midY, midZ], m.wall)
  west.rotation.y = Math.PI / 2
  const east = plane('ROOM_WALL_EAST', [depth, HEIGHT], [EAST, midY, midZ], m.wall)
  east.rotation.y = -Math.PI / 2

  room.add(floor, ceiling, north, south, west, east, createChair(m))
  return room
}

/** A raised seat for the high desk. Tops out at 0.98 m to stay below the K4 frame. */
function createChair(m: GreyboxMaterials): Group {
  const chair = new Group()
  chair.name = 'CHAIR'
  chair.add(
    cylinder('CHAIR_BASE', 0.28, 0.04, [0, 0.02, 0], m.metal),
    cylinder('CHAIR_COLUMN', 0.03, 0.545, [0, 0.3125, 0], m.metal),
    box('CHAIR_SEAT', [0.48, 0.07, 0.46], [0, 0.62, 0], m.device),
    box('CHAIR_BACK', [0.44, 0.36, 0.05], [0, 0.8, 0.25], m.device),
  )
  return chair
}
