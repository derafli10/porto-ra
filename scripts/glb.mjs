import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

/** Lists the `.glb` files in a folder. A missing folder counts as empty. */
export function listModels(folder) {
  try {
    return readdirSync(folder)
      .filter((name) => name.toLowerCase().endsWith('.glb'))
      .sort()
      .map((name) => ({ name, path: join(folder, name), bytes: statSync(join(folder, name)).size }))
  } catch {
    return []
  }
}

/** Splits a binary glTF into its JSON description and its data chunk. */
export function readGlb(path) {
  const file = readFileSync(path)
  if (file.length < 20 || file.toString('latin1', 0, 4) !== 'glTF') {
    throw new Error(`${path} is not a binary glTF file`)
  }
  const jsonLength = file.readUInt32LE(12)
  const json = JSON.parse(file.toString('utf8', 20, 20 + jsonLength))
  const dataStart = 20 + jsonLength + 8
  return { json, data: dataStart < file.length ? file.subarray(dataStart) : Buffer.alloc(0) }
}
