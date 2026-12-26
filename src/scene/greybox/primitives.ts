import { BoxGeometry, CylinderGeometry, Mesh, PlaneGeometry } from 'three'
import type { BufferGeometry, Material } from 'three'

export type Vec3 = readonly [x: number, y: number, z: number]

function place(name: string, geometry: BufferGeometry, material: Material, position: Vec3): Mesh {
  const mesh = new Mesh(geometry, material)
  mesh.name = name
  mesh.position.set(...position)
  return mesh
}

/** Size and centre position in metres. */
export function box(name: string, size: Vec3, position: Vec3, material: Material): Mesh {
  return place(name, new BoxGeometry(...size), material, position)
}

/** Faces local +Z. */
export function plane(
  name: string,
  size: readonly [width: number, height: number],
  position: Vec3,
  material: Material,
): Mesh {
  return place(name, new PlaneGeometry(...size), material, position)
}

export function cylinder(
  name: string,
  radius: number,
  height: number,
  position: Vec3,
  material: Material,
): Mesh {
  return place(name, new CylinderGeometry(radius, radius, height, 24), material, position)
}
