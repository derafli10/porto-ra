import { Mesh } from 'three'
import type { Object3D } from 'three'

/** Exact names from PRD 01. Later phases and the final .glb files rely on them. */
export const MESH = {
  monitorScreen: 'MONITOR_SCREEN',
  serverRack: 'SERVER_RACK',
  backWallWindow: 'BACK_WALL_WINDOW',
  stm32Monitor: 'STM32_MONITOR',
  healthOledScreen: 'HEALTH_OLED_SCREEN',
} as const

export const SERVER_LED_PREFIX = 'SERVER_LED_'

/** These carry a texture later, so a Group with the right name is not enough. */
const MUST_BE_MESH: readonly string[] = [
  MESH.monitorScreen,
  MESH.backWallWindow,
  MESH.healthOledScreen,
]

/** Returns every broken contract and logs each one in development. */
export function validateSceneContracts(root: Object3D): string[] {
  const problems: string[] = []

  for (const name of Object.values(MESH)) {
    const object = root.getObjectByName(name)
    if (!object) problems.push(`Missing required object "${name}"`)
    else if (MUST_BE_MESH.includes(name) && !(object instanceof Mesh)) {
      problems.push(`"${name}" must be a Mesh, found ${object.type}`)
    }
  }

  let hasLed = false
  root.traverse((object) => {
    if (object.name.startsWith(SERVER_LED_PREFIX)) hasLed = true
  })
  if (!hasLed) problems.push(`Missing at least one "${SERVER_LED_PREFIX}*" object`)

  if (import.meta.env.DEV) {
    for (const problem of problems) console.warn(`[scene contract] ${problem}`)
  }
  return problems
}
