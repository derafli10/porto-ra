// Checks public/ and the last build against PRD 06: npm run build && npm run audit:assets
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { listModels, readGlb } from './glb.mjs'

const BUDGET = 4.5 * 1024 * 1024
const MAX_DRAW_CALLS = 150
const MAX_TEXTURE = 1024
const MAX_LIGHTMAP = 2048
/** Which names each file is expected to bring. The app checks sizes and positions. */
const EXPECTED = {
  'desk-scene.glb': ['MONITOR_SCREEN'],
  'room-dressing.glb': ['ROOM_DRESSING', 'BENCH_TOOLS', 'COMPUTER_SET'],
  'server-rack.glb': ['SERVER_RACK', 'SERVER_LED_*'],
  'stm32-monitor.glb': ['STM32_MONITOR', 'HEALTH_OLED_SCREEN'],
}

/** Built files that only download when a model uses the matching extension. */
const ON_DEMAND = [
  { file: /^AssetLoader/, extension: /./ },
  { file: /^meshopt/, extension: /meshopt/ },
  { file: /^DRACOLoader/, extension: /draco/ },
  { file: /^draco/, extension: /draco/ },
  { file: /^(KTX2Loader|basis)/, extension: /basisu/ },
]

const problems = []
const kb = (bytes) => `${(bytes / 1024).toFixed(1).padStart(8)} KB`

function imageSize(bytes, type) {
  if (type === 'image/png') return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)]
  if (type === 'image/ktx2') return [bytes.readUInt32LE(20), bytes.readUInt32LE(24)]
  if (type === 'image/webp') {
    const kind = bytes.toString('latin1', 12, 16)
    if (kind === 'VP8X') return [bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1]
    if (kind === 'VP8 ') return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff]
    const packed = bytes.readUInt32LE(21)
    return [(packed & 0x3fff) + 1, ((packed >> 14) & 0x3fff) + 1]
  }
  if (type === 'image/jpeg') {
    for (let at = 2; at < bytes.length; ) {
      const marker = bytes[at + 1]
      const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)
      if (isFrame) return [bytes.readUInt16BE(at + 7), bytes.readUInt16BE(at + 5)]
      at += 2 + bytes.readUInt16BE(at + 2)
    }
  }
  return null
}

function auditModel({ name, path, bytes }) {
  const { json, data } = readGlb(path)
  const nodes = json.nodes ?? []
  let drawCalls = 0
  let triangles = 0
  for (const node of nodes) {
    if (node.mesh === undefined) continue
    for (const primitive of json.meshes[node.mesh].primitives) {
      drawCalls += 1
      const accessor = primitive.indices ?? primitive.attributes.POSITION
      triangles += json.accessors[accessor].count / 3
    }
  }
  const extensions = (json.extensionsUsed ?? []).join(', ') || 'none'
  console.log(`${kb(bytes)}  ${name}: ${drawCalls} draw calls, ${Math.round(triangles)} triangles, extensions: ${extensions}`)
  if (!/meshopt|draco/.test(extensions)) problems.push(`${name}: geometry is not compressed`)

  for (const image of json.images ?? []) {
    if (image.bufferView === undefined) continue
    const { byteOffset = 0, byteLength } = json.bufferViews[image.bufferView]
    const size = imageSize(data.subarray(byteOffset, byteOffset + byteLength), image.mimeType)
    const label = image.name || 'unnamed texture'
    console.log(`${kb(byteLength)}    ${label}: ${size ? size.join('x') : 'unknown size'} ${image.mimeType}`)
    const limit = /lightmap/i.test(label) ? MAX_LIGHTMAP : MAX_TEXTURE
    if (size && Math.max(...size) > limit) problems.push(`${name}: ${label} is over ${limit} px`)
    if (!/webp|ktx2/.test(image.mimeType)) problems.push(`${name}: ${label} should be WebP or KTX2`)
  }

  const names = nodes.map((node) => node.name ?? '')
  for (const wanted of EXPECTED[name] ?? []) {
    const found = wanted.endsWith('*')
      ? names.some((candidate) => candidate.startsWith(wanted.slice(0, -1)))
      : names.includes(wanted)
    if (!found) problems.push(`${name}: "${wanted}" is missing`)
  }
  return { bytes, drawCalls, extensions }
}

let total = 0
console.log('Models')
const audited = listModels('public/models').map(auditModel)
if (audited.length === 0) console.log('  none yet, the greybox is used')
for (const { bytes } of audited) total += bytes
const drawCalls = audited.reduce((sum, model) => sum + model.drawCalls, 0)
if (drawCalls > MAX_DRAW_CALLS) problems.push(`${drawCalls} draw calls, the limit is ${MAX_DRAW_CALLS}`)

console.log('\nPage, compressed')
const built = 'dist/assets'
if (!existsSync(built)) problems.push('no build found, run "npm run build" first')
else {
  for (const file of readdirSync(built)) {
    if (!/\.(js|css|wasm)$/.test(file)) continue
    const condition = ON_DEMAND.find((entry) => entry.file.test(file))
    if (condition && !audited.some((model) => condition.extension.test(model.extensions))) continue
    // Fallback for browsers without WebAssembly, and Draco's general build.
    if (/^draco_decoder.*\.js$/.test(file)) continue
    const size = gzipSync(readFileSync(join(built, file))).length
    total += size
    console.log(`${kb(size)}  ${file}`)
  }
}
for (const folder of ['public/fonts', 'public/images', 'public/env']) {
  if (!existsSync(folder)) continue
  let size = 0
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) size += statSync(join(entry.parentPath, entry.name)).size
  }
  total += size
  console.log(`${kb(size)}  ${folder}`)
}

console.log(`\n${kb(total)}  total, ${((total / BUDGET) * 100).toFixed(0)}% of the 4.5 MB budget`)
if (total > BUDGET) problems.push('over the 4.5 MB budget')
if (problems.length > 0) {
  console.log(`\nProblems\n${problems.map((problem) => `  ${problem}`).join('\n')}`)
  process.exitCode = 1
} else console.log('No problems found')
