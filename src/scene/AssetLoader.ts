import {
  CubeTexture,
  DataTexture,
  HalfFloatType,
  LinearMipmapLinearFilter,
  LinearSRGBColorSpace,
  RGBAFormat,
} from 'three'
import type { Group, WebGLRenderer } from 'three'
import type { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import type { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'

export interface ModelFile {
  name: string
  bytes: number
  extensions: readonly string[]
}

const FOLDER = '/models/'
const ENVIRONMENT = '/env/workspace.hdr'

/**
 * Loads compressed `.glb` files with progress in real bytes. Each decoder downloads only
 * if one of the files needs it.
 */
export class AssetLoader {
  private readonly loader = new GLTFLoader()
  private readonly abort = new AbortController()
  private draco: DRACOLoader | null = null
  private ktx2: KTX2Loader | null = null

  static async create(files: readonly ModelFile[], renderer: WebGLRenderer): Promise<AssetLoader> {
    const assets = new AssetLoader()
    const used = new Set(files.flatMap(({ extensions }) => extensions))
    const setups: Promise<void>[] = []
    if (used.has('EXT_meshopt_compression') || used.has('KHR_meshopt_compression')) {
      setups.push(
        import('three/addons/libs/meshopt_decoder.module.js').then(({ MeshoptDecoder }) => {
          assets.loader.setMeshoptDecoder(MeshoptDecoder)
        }),
      )
    }
    if (used.has('KHR_draco_mesh_compression')) {
      setups.push(
        import('three/addons/loaders/DRACOLoader.js').then(({ DRACOLoader, DRACO_GLTF_CONFIG }) => {
          // The build made for glTF is a third smaller.
          assets.draco = new DRACOLoader().setDecoderPath(DRACO_GLTF_CONFIG)
          assets.loader.setDRACOLoader(assets.draco)
        }),
      )
    }
    if (used.has('KHR_texture_basisu')) {
      setups.push(
        import('three/addons/loaders/KTX2Loader.js').then(({ KTX2Loader }) => {
          assets.ktx2 = new KTX2Loader().detectSupport(renderer)
          assets.loader.setKTX2Loader(assets.ktx2)
        }),
      )
    }
    await Promise.all(setups)
    return assets
  }

  /** `onBytes` gets the size of each piece as it arrives. */
  async load(name: string, onBytes: (count: number) => void): Promise<Group> {
    const response = await fetch(`${FOLDER}${name}`, { signal: this.abort.signal })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const buffer = await readAll(response, onBytes)
    const { scene } = await this.loader.parseAsync(buffer, FOLDER)
    return scene
  }

  /**
   * What metal reflects, already blurred for each roughness by
   * scripts/blender_assemble_scene.py. Doing that here would freeze the page.
   */
  async loadEnvironment(): Promise<CubeTexture> {
    const response = await fetch(ENVIRONMENT, { signal: this.abort.signal })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const { data, width, height, type } = new HDRLoader().parse(await response.arrayBuffer())
    if (!(data instanceof Uint16Array) || !width || !height) throw new Error('Unexpected HDR format')

    // Six sides next to each other, then the same at half the size below, and so on.
    const levels: DataTexture[][] = []
    for (let side = width / 6, top = 0; top < height; top += side, side /= 2) {
      levels.push(
        Array.from({ length: 6 }, (_, face) => {
          const pixels = new Uint16Array(side * side * 4)
          for (let row = 0; row < side; row += 1) {
            const start = ((top + row) * width + face * side) * 4
            pixels.set(data.subarray(start, start + side * 4), row * side * 4)
          }
          return new DataTexture(pixels, side, side, RGBAFormat, type)
        }),
      )
    }
    // three.js takes the number of smaller levels as the last one's index, which counts one
    // too few for a cube it did not draw itself. An unused level at the end makes up for it.
    const { width: last } = levels[levels.length - 1][0].image
    levels.push(Array.from({ length: 6 }, () => new DataTexture(new Uint16Array(last * last), last / 2, last / 2, RGBAFormat, type)))
    const cube = new CubeTexture(levels[0])
    // three.js reads the smaller levels from here; its types only describe canvas images.
    cube.mipmaps = levels.slice(1).map((image) => ({ image })) as unknown as typeof cube.mipmaps
    cube.isPMREMTexture = true
    cube.type = type ?? HalfFloatType
    cube.colorSpace = LinearSRGBColorSpace
    cube.minFilter = LinearMipmapLinearFilter
    cube.generateMipmaps = false
    cube.needsUpdate = true
    return cube
  }

  /** Stops downloads still under way and closes the decoder workers. */
  dispose(): void {
    this.abort.abort()
    this.draco?.dispose()
    this.ktx2?.dispose()
  }
}

async function readAll(response: Response, onBytes: (count: number) => void): Promise<ArrayBuffer> {
  if (!response.body) return response.arrayBuffer()
  const chunks: Uint8Array[] = []
  let length = 0
  const reader = response.body.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    length += value.byteLength
    onBytes(value.byteLength)
  }
  const joined = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) {
    joined.set(chunk, offset)
    offset += chunk.byteLength
  }
  return joined.buffer
}
