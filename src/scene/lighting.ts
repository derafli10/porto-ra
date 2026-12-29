import { AmbientLight, Color, DirectionalLight, FogExp2, Group, PointLight } from 'three'
import { BakedLight } from './bakedLight'
import { DESK_TOP_Y } from './layout'

export interface LightRig {
  group: Group
  ambient: AmbientLight
  /** Soft room fill, also what lifts the STM32 bench. */
  fill: DirectionalLight
  /** Warm desk lamp. */
  lamp: PointLight
  fog: FogExp2
  /** The light inside the models' own images. */
  baked: BakedLight
  /** 0 is the normal room, 1 the S4 alert. Darkens the room and leaves the red to the lamp. */
  setAlert(amount: number): void
}

/** Dim and near neutral, so PRD 02's crimson reads as a signal, not a flood. */
const ALERT_AMBIENT = new Color(0x6e5e60)
const ALERT_FILL = new Color(0x6a4448)
const ALERT_LAMP = new Color(0xd8283a)

/** The baked sources, normally and during the alert. Each is a colour and a strength. */
const BAKED = {
  lamp: [new Color(0xffc98f).multiplyScalar(1.65), new Color(0xd8283a).multiplyScalar(1.8)],
  room: [new Color(0xe6ebf2).multiplyScalar(4), new Color(0x6e5e60).multiplyScalar(4)],
  monitor: [new Color(0xcfdcf0).multiplyScalar(1.4), new Color(0xff1e2d).multiplyScalar(1.4)],
} as const

/**
 * How strongly surfaces reflect the picture of the room, normally and during the S4 alert.
 * The picture shows the normal light, so left alone it would wash out the red.
 */
export const REFLECTION = 0.9
export const REFLECTION_ALERT = 0.12

/**
 * PRD 01 caps the rig at one ambient plus two realtime lights so it stays
 * compatible with baked lighting. Screens and LEDs glow through emissive materials.
 */
export function createLightRig(fogColor: number): LightRig {
  const group = new Group()
  group.name = 'LIGHT_RIG'

  const ambient = new AmbientLight(0xdfe4ea, 0.65)

  const fill = new DirectionalLight(0xe6ebf2, 1)
  fill.position.set(-1.6, 2.8, 1.4)

  const lamp = new PointLight(0xffc98f, 1.8, 6, 2)
  // Under the lamp's shade, see LAMP_X in scripts/blender_assemble_scene.py.
  lamp.position.set(-0.5, DESK_TOP_Y + 0.415, -1.47)

  group.add(ambient, fill, lamp)

  const normal = [ambient, fill, lamp].map((light) => light.color.clone())
  const baked = new BakedLight()
  const colorBaked = (amount: number): void => {
    for (const source of ['lamp', 'room', 'monitor'] as const) {
      baked.colors[source].lerpColors(BAKED[source][0], BAKED[source][1], amount)
    }
  }
  colorBaked(0)
  return {
    group,
    ambient,
    fill,
    lamp,
    fog: new FogExp2(fogColor, 0.06),
    baked,
    setAlert(amount) {
      ambient.color.lerpColors(normal[0], ALERT_AMBIENT, amount)
      fill.color.lerpColors(normal[1], ALERT_FILL, amount)
      lamp.color.lerpColors(normal[2], ALERT_LAMP, amount)
      colorBaked(amount)
    },
  }
}
