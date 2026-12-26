// Builds public/models with Blender 5.3: npm run models [-- stm32 rack desk]
// Add --blend to also save editable .blend files, or --draft for quick, grainy shadows.
import { spawn } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import * as layout from '../src/scene/layout.ts'
import { readGlb } from './glb.mjs'

const MODELS = {
  stm32: { script: 'stm32_monitor.py', file: 'stm32-monitor' },
  rack: { script: 'server_rack.py', file: 'server-rack' },
  desk: { script: 'desk_scene.py', file: 'desk-scene' },
}
const USUAL_PLACES = [
  'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe',
  '/Applications/Blender.app/Contents/MacOS/Blender',
]
const scripts = resolve(import.meta.dirname, 'blender')
const target = resolve(import.meta.dirname, '../public/models')

const args = process.argv.slice(2)
const keepBlend = args.includes('--blend')
const draft = args.includes('--draft')
const wanted = args.filter((arg) => !arg.startsWith('--'))
const unknown = wanted.filter((name) => !(name in MODELS))
if (unknown.length > 0) {
  console.error(`Unknown model ${unknown.join(', ')}. Choose from ${Object.keys(MODELS).join(', ')}.`)
  process.exit(1)
}

const blender = process.env.BLENDER ?? USUAL_PLACES.find(existsSync) ?? 'blender'
const work = mkdtempSync(join(tmpdir(), 'models-'))
mkdirSync(target, { recursive: true })
const names = wanted.length > 0 ? wanted : Object.keys(MODELS)
// All at once, sharing the processor between them.
const threads = Math.max(1, Math.floor(availableParallelism() / names.length))

/** Resolves to Blender's exit code and everything it printed. */
function run(script, settings) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      blender,
      ['--background', '--factory-startup', '--threads', String(threads), '--python-exit-code', '1',
        '--python', join(scripts, script), '--', JSON.stringify(settings)],
    )
    let output = ''
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (data) => (output += data))
    child.on('error', reject)
    child.on('close', (code) => resolve({ code, output }))
  })
}

async function build(name) {
  const { script, file } = MODELS[name]
  const out = join(work, `${file}.glb`)
  const settings = { out, draft, layout: { ...layout } }
  if (keepBlend) settings.blend = join(scripts, `${file}.blend`)
  const started = performance.now()
  const { code, output } = await run(script, settings)
  for (const line of output.split('\n')) if (line.startsWith('[models]')) console.log(line.trim())
  if (code !== 0 || !existsSync(out)) {
    console.error(`${name} failed, so public/models/${file}.glb was not touched.`)
    console.error(output.trim().split('\n').slice(-25).join('\n'))
    process.exitCode = 1
    return
  }
  const { json } = readGlb(out)
  const primitives = json.nodes.flatMap(({ mesh }) => (mesh === undefined ? [] : json.meshes[mesh].primitives))
  const triangles = primitives.reduce((sum, { indices }) => sum + json.accessors[indices].count / 3, 0)
  copyFileSync(out, join(target, `${file}.glb`))
  const kb = (statSync(out).size / 1024).toFixed(0)
  const seconds = ((performance.now() - started) / 1000).toFixed(0)
  console.log(`${file}.glb: ${kb} KB, ${primitives.length} draw calls, ${triangles} triangles, ${seconds} s`)
}

try {
  await Promise.all(names.map(build))
} catch (error) {
  console.error(`Could not start Blender (${error.message}). Set BLENDER to its full path.`)
  process.exitCode = 1
} finally {
  rmSync(work, { recursive: true, force: true })
}
