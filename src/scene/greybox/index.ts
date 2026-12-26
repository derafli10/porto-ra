import { Group } from 'three'
import { createGreyboxMaterials } from '../materials'
import { createEastBench } from './eastBench'
import { createNorthDesk } from './northDesk'
import { createRoom } from './room'
import { createSouthWall } from './southWall'
import { createWestServer } from './westServer'

/**
 * Each zone is authored around a floor-level origin facing +Z, then turned
 * toward the chair. Positions are the PRD 01 zone centres; 1 unit is 1 metre.
 */
export function createGreybox(): Group {
  const m = createGreyboxMaterials()
  const root = new Group()
  root.name = 'GREYBOX'

  const north = createNorthDesk(m)
  north.position.set(0, 0, -1.2)

  const west = createWestServer(m)
  west.position.set(-1.5, 0, 0)
  west.rotation.y = Math.PI / 2

  const south = createSouthWall(m)
  south.position.set(0, 0, 1.8)
  south.rotation.y = Math.PI

  const east = createEastBench(m)
  east.position.set(1.5, 0, 0)
  east.rotation.y = -Math.PI / 2

  root.add(createRoom(m), north, west, south, east)
  return root
}
