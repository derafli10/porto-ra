import { Group } from 'three'
import { MESH } from '../contracts'
import type { GreyboxMaterials } from '../materials'
import { box, cylinder, plane } from './primitives'

const WINDOW_Y = 1.4
const WINDOW_WIDTH = 1.3
const WINDOW_HEIGHT = 0.9
const FRAME = 0.05

export function createSouthWall(m: GreyboxMaterials): Group {
  const zone = new Group()
  zone.name = 'ZONE_SOUTH'

  const halfW = WINDOW_WIDTH / 2 + FRAME / 2
  const halfH = WINDOW_HEIGHT / 2 + FRAME / 2
  const outerW = WINDOW_WIDTH + FRAME * 2
  const frameDepth = 0.08
  zone.add(
    plane(MESH.backWallWindow, [WINDOW_WIDTH, WINDOW_HEIGHT], [0, WINDOW_Y, 0], m.windowGlass),
    box('WINDOW_FRAME_TOP', [outerW, FRAME, frameDepth], [0, WINDOW_Y + halfH, 0], m.prop),
    box('WINDOW_FRAME_BOTTOM', [outerW, FRAME, frameDepth], [0, WINDOW_Y - halfH, 0], m.prop),
    box('WINDOW_FRAME_LEFT', [FRAME, WINDOW_HEIGHT, frameDepth], [-halfW, WINDOW_Y, 0], m.prop),
    box('WINDOW_FRAME_RIGHT', [FRAME, WINDOW_HEIGHT, frameDepth], [halfW, WINDOW_Y, 0], m.prop),
    box('WINDOW_MULLION', [0.025, WINDOW_HEIGHT, 0.04], [0, WINDOW_Y, 0], m.prop),
  )

  // Motion reference for the 180 degree turn: a thin amber strip.
  zone.add(box('BACK_WALL_ACCENT', [2.6, 0.012, 0.012], [0, 2.05, -0.08], m.accentAmber))

  zone.add(
    box('TROPHY_SHELF', [0.5, 0.025, 0.18], [1.15, 1.3, 0], m.furniture),
    cylinder('TROPHY_1', 0.035, 0.16, [1.02, 1.3925, 0], m.prop),
    box('TROPHY_2', [0.09, 0.12, 0.03], [1.16, 1.3725, 0], m.prop),
    cylinder('TROPHY_3', 0.03, 0.1, [1.29, 1.3625, 0], m.prop),
  )
  return zone
}
