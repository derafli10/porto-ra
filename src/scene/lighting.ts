import { AmbientLight, Color, DirectionalLight, FogExp2, Group, PointLight } from 'three'
import { DESK_TOP_Y } from './layout'

export interface LightRig {
  group: Group
  ambient: AmbientLight
  /** Soft room fill, also what lifts the STM32 bench. */
  fill: DirectionalLight
  /** Warm desk lamp. */
  lamp: PointLight
  fog: FogExp2
  /** 0 is the normal room, 1 the S4 alert. Darkens the room and leaves the red to the lamp. */
  setAlert(amount: number): void
}

/** Dim and near neutral, so PRD 02's crimson reads as a signal, not a flood. */
const ALERT_AMBIENT = new Color(0x6e5e60)
const ALERT_FILL = new Color(0x6a4448)
const ALERT_LAMP = new Color(0xd8283a)

/**
 * How strongly surfaces reflect the studio image, normally and during the S4 alert. The
 * image is white, so left alone it would wash out the red.
 */
export const REFLECTION = 0.25
export const REFLECTION_ALERT = 0.06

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
  return {
    group,
    ambient,
    fill,
    lamp,
    fog: new FogExp2(fogColor, 0.06),
    setAlert(amount) {
      ambient.color.lerpColors(normal[0], ALERT_AMBIENT, amount)
      fill.color.lerpColors(normal[1], ALERT_FILL, amount)
      lamp.color.lerpColors(normal[2], ALERT_LAMP, amount)
    },
  }
}
