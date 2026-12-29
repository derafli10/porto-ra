import { Color, Mesh, MeshStandardMaterial, NoColorSpace, Vector3 } from 'three'
import type { Object3D } from 'three'

/** Colour times brightness of each light source in the baked images. */
export interface BakedColors {
  /** Desk lamp and the strip on the wall. */
  lamp: Color
  /** Ceiling, window and everything else that is cool and soft. */
  room: Color
  /** Glow of the main monitor. */
  monitor: Color
}

/** The brightest light each channel can hold, from RANGES in scripts/blender/lighting.py. */
const RANGES = new Vector3(10, 1.2, 1.6)

/** Light images are named so. The night view behind the window really is an emission map. */
const PREFIX = 'light_'

/**
 * The models carry the light that Blender worked out: one image per group, with a source in
 * each colour channel. This colours the three and adds them up. The realtime lights then
 * only make highlights, and those fade where hardly any light arrives.
 */
const SHADER = /* glsl */ `
#include <lights_fragment_maps>
{
  vec3 stored = texture2D( lightMap, vLightMapUv ).rgb;
  vec3 amount = stored * stored * bakedRanges;
  // The last bit keeps the space under the desks from turning black.
  irradiance = amount.r * bakedLamp + ( amount.g + 0.015 ) * bakedRoom + amount.b * bakedMonitor;
  float reached = clamp( dot( irradiance, vec3( 0.2126, 0.7152, 0.0722 ) ) * 2.5, 0.0, 1.0 );
  radiance *= reached;
  reflectedLight.directSpecular *= reached;
  reflectedLight.directDiffuse = vec3( 0.0 );
}
`

export class BakedLight {
  readonly colors: BakedColors = { lamp: new Color(), room: new Color(), monitor: new Color() }

  /**
   * Moves the light images to where three.js expects them. glTF has no place for them, so
   * the export puts them in the emission slot. Call it before the model is first drawn.
   */
  apply(root: Object3D): void {
    const materials = new Set<MeshStandardMaterial>()
    root.traverse((object) => {
      if (!(object instanceof Mesh)) return
      const material = object.material as unknown
      for (const entry of Array.isArray(material) ? material : [material]) {
        if (entry instanceof MeshStandardMaterial && entry.emissiveMap?.name.startsWith(PREFIX)) materials.add(entry)
      }
    })
    for (const material of materials) this.convert(material)
  }

  private convert(material: MeshStandardMaterial): void {
    const light = material.emissiveMap
    if (!light) return
    light.colorSpace = NoColorSpace
    material.lightMap = light
    material.emissiveMap = null
    material.emissive.setScalar(0)
    const { lamp, room, monitor } = this.colors
    material.onBeforeCompile = (shader) => {
      shader.uniforms.bakedRanges = { value: RANGES }
      shader.uniforms.bakedLamp = { value: lamp }
      shader.uniforms.bakedRoom = { value: room }
      shader.uniforms.bakedMonitor = { value: monitor }
      shader.fragmentShader = `uniform vec3 bakedRanges, bakedLamp, bakedRoom, bakedMonitor;\n${shader.fragmentShader}`.replace(
        '#include <lights_fragment_maps>',
        SHADER,
      )
    }
    material.customProgramCacheKey = () => 'baked-light'
    material.needsUpdate = true
  }
}
