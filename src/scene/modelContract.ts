import { Box3, Light, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Vector3 } from 'three'
import type { Camera, Object3D } from 'three'
import { MESH, SERVER_LED_PREFIX } from './contracts'
import { disposeObject } from './dispose'

/** Camera keyframes and the K8 handoff were tuned to these, so there is little slack. */
const SCREEN_NAMES: readonly string[] = [MESH.monitorScreen, MESH.healthOledScreen]
const SCREEN_OFFSET = 0.02
const SCREEN_SIZE = 0.03
const FLATNESS = 0.002
/** Objects the camera frames and the hotspot cards point at. */
const FOCUS_NAMES: readonly string[] = [MESH.serverRack, MESH.stm32Monitor]
const FOCUS_OFFSET = 0.1

interface Plane {
  center: Vector3
  normal: Vector3
  up: Vector3
  right: Vector3
  width: number
  height: number
}

/**
 * Everything wrong with `incoming` as a stand-in for `current`, judged by what the
 * greybox part provides. Both need up-to-date world matrices.
 */
export function checkReplacement(current: Object3D, incoming: Object3D): string[] {
  const problems: string[] = []
  for (const name of Object.values(MESH)) {
    const before = current.getObjectByName(name)
    if (!before) continue
    const after = incoming.getObjectByName(name)
    if (!after) problems.push(`"${name}" is missing`)
    else if (SCREEN_NAMES.includes(name)) problems.push(...checkScreen(name, before, after))
    else if (FOCUS_NAMES.includes(name)) {
      const offset = centerOf(before).distanceTo(centerOf(after))
      if (offset > FOCUS_OFFSET) problems.push(`"${name}" is ${toCm(offset)} cm from where the camera looks`)
    }
  }
  if (hasLed(current, false) && !hasLed(incoming, true)) {
    problems.push(`Needs at least one "${SERVER_LED_PREFIX}*" mesh with a standard material`)
  }
  return problems
}

/**
 * Puts a plain rectangle where each modelled screen is. Exports differ in how they turn
 * and unwrap a plane; this way the canvas is never mirrored or upside down.
 */
export function normalizeScreens(root: Object3D): void {
  for (const name of SCREEN_NAMES) {
    const source = root.getObjectByName(name)
    if (!(source instanceof Mesh)) continue
    const { center, normal, up, right, width, height } = readPlane(source)
    const screen = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial())
    screen.name = name
    screen.applyMatrix4(new Matrix4().makeBasis(right, up, normal).setPosition(center))
    source.name = ''
    if (source === root) {
      // The screen is the whole model, so it keeps the node and loses its shape.
      source.geometry.dispose()
      source.geometry = screen.geometry
      source.material = screen.material
      source.name = name
      screen.matrix.decompose(source.position, source.quaternion, source.scale)
      continue
    }
    root.attach(screen)
    disposeObject(source)
  }
}

/** PRD 01 allows three lights and one camera, and the scene already has them. */
export function removeLightsAndCameras(root: Object3D): void {
  const extras: Object3D[] = []
  root.traverse((object) => {
    if (object instanceof Light || (object as Partial<Camera>).isCamera) extras.push(object)
  })
  for (const extra of extras) extra.removeFromParent()
}

function checkScreen(name: string, before: Object3D, after: Object3D): string[] {
  if (!(before instanceof Mesh)) return []
  if (!(after instanceof Mesh)) return [`"${name}" must be one mesh with one material`]
  const wanted = readPlane(before)
  const found = readPlane(after)
  const problems: string[] = []
  if (!isFlat(after, found)) problems.push(`"${name}" must be flat`)
  const offset = wanted.center.distanceTo(found.center)
  if (offset > SCREEN_OFFSET) problems.push(`"${name}" is ${toCm(offset)} cm out of place`)
  if (wanted.normal.dot(found.normal) < 0.995) problems.push(`"${name}" faces the wrong way`)
  for (const side of ['width', 'height'] as const) {
    if (Math.abs(found[side] / wanted[side] - 1) > SCREEN_SIZE) {
      problems.push(`"${name}" ${side} is ${toCm(found[side])} cm, expected ${toCm(wanted[side])}`)
    }
  }
  return problems
}

function vertices(mesh: Mesh): Vector3[] {
  const positions = mesh.geometry.getAttribute('position')
  return Array.from({ length: positions.count }, (_, index) =>
    new Vector3().fromBufferAttribute(positions, index).applyMatrix4(mesh.matrixWorld),
  )
}

/** Measures an upright rectangle in world space, whichever way it was modelled. */
function readPlane(mesh: Mesh): Plane {
  const points = vertices(mesh)
  const index = mesh.geometry.getIndex()
  const corner = (at: number): Vector3 => points[index ? index.getX(at) : at]
  const normal = corner(1).clone().sub(corner(0)).cross(corner(2).clone().sub(corner(0))).normalize()
  const up = new Vector3(0, 1, 0).addScaledVector(normal, -normal.y).normalize()
  const right = up.clone().cross(normal)
  const along = (axis: Vector3): [number, number] => {
    const values = points.map((point) => point.dot(axis))
    return [Math.min(...values), Math.max(...values)]
  }
  const [left, end] = along(right)
  const [bottom, top] = along(up)
  const center = new Vector3()
    .addScaledVector(right, (left + end) / 2)
    .addScaledVector(up, (bottom + top) / 2)
    .addScaledVector(normal, corner(0).dot(normal))
  return { center, normal, up, right, width: end - left, height: top - bottom }
}

function isFlat(mesh: Mesh, { center, normal }: Plane): boolean {
  return vertices(mesh).every((point) => Math.abs(point.sub(center).dot(normal)) < FLATNESS)
}

function centerOf(object: Object3D): Vector3 {
  return new Box3().setFromObject(object).getCenter(new Vector3())
}

function hasLed(root: Object3D, standardOnly: boolean): boolean {
  let found = false
  root.traverse((object) => {
    if (!object.name.startsWith(SERVER_LED_PREFIX) || !(object instanceof Mesh)) return
    if (!standardOnly || object.material instanceof MeshStandardMaterial) found = true
  })
  return found
}

function toCm(metres: number): string {
  return (metres * 100).toFixed(1)
}
