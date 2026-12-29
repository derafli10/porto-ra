// Bakes blender/workspace_wip.blend into public/models: npm run models [-- stm32 rack desk dressing]
// Add --draft for quick, grainy shadows and --out=folder to leave the site's files alone.
// Files are replaced only if every one was built.
import { spawn } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { readGlb } from './glb.mjs'

/** What each file must contain. The app checks sizes and positions again when it loads. */
const MODELS = {
  stm32: { file: 'stm32-monitor', names: ['STM32_MONITOR', 'HEALTH_OLED_SCREEN'] },
  rack: { file: 'server-rack', names: ['SERVER_RACK', 'SERVER_LED_01'] },
  // Also makes what metal reflects, a small picture of the whole room.
  desk: { file: 'desk-scene', environment: true, names: ['ROOM', 'ZONE_NORTH', 'MONITOR_SCREEN', 'ZONE_SOUTH', 'BACK_WALL_WINDOW'] },
  dressing: { file: 'room-dressing', names: ['ROOM_DRESSING', 'BENCH_TOOLS', 'COMPUTER_SET'] },
}
const USUAL_PLACES = [
  'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe',
  '/Applications/Blender.app/Contents/MacOS/Blender',
]
const script = resolve(import.meta.dirname, 'blender_export_site.py')
const scene = resolve(import.meta.dirname, '../blender/workspace_wip.blend')

const args = process.argv.slice(2)
const out = args.find((arg) => arg.startsWith('--out='))?.slice('--out='.length)
const target = out ? resolve(out) : resolve(import.meta.dirname, '../public/models')
const environmentTarget = out ? target : resolve(import.meta.dirname, '../public/env')
const draft = args.includes('--draft')
const wanted = args.filter((arg) => !arg.startsWith('--'))
const unknown = wanted.filter((name) => !(name in MODELS))
if (unknown.length > 0) {
  console.error(`Unknown model ${unknown.join(', ')}. Choose from ${Object.keys(MODELS).join(', ')}.`)
  process.exit(1)
}

if (!existsSync(scene)) {
  console.error('blender/workspace_wip.blend is missing. The README says how to build it.')
  process.exit(1)
}

const blender = process.env.BLENDER ?? USUAL_PLACES.find(existsSync) ?? 'blender'
const work = mkdtempSync(join(tmpdir(), 'models-'))
mkdirSync(target, { recursive: true })
const names = wanted.length > 0 ? wanted : Object.keys(MODELS)
// All at once, sharing the processor between them.
const threads = Math.max(1, Math.floor(availableParallelism() / names.length))

/** Resolves to Blender's exit code and everything it printed. */
function run(settings) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      blender,
      ['--background', '--factory-startup', '--threads', String(threads), scene, '--python-exit-code', '1',
        '--python', script, '--', JSON.stringify(settings)],
    )
    let output = ''
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (data) => (output += data))
    child.on('error', reject)
    child.on('close', (code) => resolve({ code, output }))
  })
}

/** Returns the finished file, or null when something was wrong with it. */
async function build(name) {
  const { file, names: wantedNames, environment } = MODELS[name]
  const out = join(work, `${file}.glb`)
  const started = performance.now()
  const reflections = join(work, 'workspace.hdr')
  const { code, output } = await run({ model: name, out, draft, ...(environment && { environment: reflections }) })
  for (const line of output.split('\n')) if (line.startsWith('[models]')) console.log(line.trim())
  if (code !== 0 || !existsSync(out) || (environment && !existsSync(reflections))) {
    console.error(`${name} failed.\n${output.trim().split('\n').slice(-25).join('\n')}`)
    return null
  }
  const { json } = readGlb(out)
  const present = new Set(json.nodes.map((node) => node.name))
  const missing = wantedNames.filter((wantedName) => !present.has(wantedName))
  if (missing.length > 0) {
    console.error(`${name} failed. It has no ${missing.join(', ')}.`)
    return null
  }
  const primitives = json.nodes.flatMap(({ mesh }) => (mesh === undefined ? [] : json.meshes[mesh].primitives))
  const triangles = primitives.reduce((sum, { indices }) => sum + json.accessors[indices].count / 3, 0)
  const kb = (statSync(out).size / 1024).toFixed(0)
  const seconds = ((performance.now() - started) / 1000).toFixed(0)
  console.log(`${file}.glb: ${kb} KB, ${primitives.length} draw calls, ${triangles} triangles, ${seconds} s`)
  const files = [{ from: out, to: join(target, `${file}.glb`) }]
  if (environment) files.push({ from: reflections, to: join(environmentTarget, 'workspace.hdr') })
  return files
}

try {
  const built = await Promise.all(names.map(build))
  if (built.every(Boolean)) for (const { from, to } of built.flat()) copyFileSync(from, to)
  else {
    console.error(`Nothing in ${target} was changed.`)
    process.exitCode = 1
  }
} catch (error) {
  console.error(`Could not start Blender (${error.message}). Set BLENDER to its full path.`)
  process.exitCode = 1
} finally {
  rmSync(work, { recursive: true, force: true })
}
