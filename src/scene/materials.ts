import { MeshStandardMaterial } from 'three'

/** Neutral greybox palette, shared so each material compiles and frees once. */
export function createGreyboxMaterials() {
  const matte = (color: number, roughness = 0.9) => new MeshStandardMaterial({ color, roughness })
  const glow = (color: number, emissive: number, emissiveIntensity: number) =>
    new MeshStandardMaterial({ color, emissive, emissiveIntensity, roughness: 0.6 })

  return {
    floor: matte(0x4a4c50),
    wall: matte(0x7c7f84),
    ceiling: matte(0x5f6266),
    furniture: matte(0x9a948a),
    metal: new MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.55, metalness: 0.3 }),
    device: matte(0x25272b, 0.7),
    prop: matte(0xb4b1aa),
    pcb: matte(0x2f4a3c, 0.75),
    monitorScreen: glow(0x0b1016, 0x2b4a68, 0.9),
    oledScreen: glow(0x050607, 0xc8d4dc, 0.7),
    instrumentScreen: glow(0x0a0d0c, 0x5a4a20, 0.6),
    windowGlass: glow(0x0a0e14, 0x1a2634, 0.8),
    accentAmber: glow(0x3a2a12, 0xd08a2e, 1.1),
    ledGreen: glow(0x0d2a16, 0x3fbf6a, 1.6),
    ledBlue: glow(0x0d1c2e, 0x4a8fd0, 1.6),
  }
}

export type GreyboxMaterials = ReturnType<typeof createGreyboxMaterials>
