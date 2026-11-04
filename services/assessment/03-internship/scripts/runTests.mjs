import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const testDirs = ['src/lib', 'src/routes', 'src/db']

function listTests(dir) {
  return readdirSync(join(root, dir), { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith('.test.ts'))
    .map((e) => `${dir}/${e.name}`)
}

const files = testDirs.flatMap(listTests).sort()
const usesVitest = (f) => /from\s+['"]vitest['"]/.test(readFileSync(join(root, f), 'utf8'))
const vitestFiles = files.filter(usesVitest)
const nodeFiles = files.filter((f) => !usesVitest(f))

function run(args) {
  const r = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' })
  return r.status ?? 1
}

let failed = 0
if (nodeFiles.length) failed |= run(['--import', 'tsx', '--test', ...nodeFiles])
if (vitestFiles.length) {
  const vitestBin = join(root, '../../../node_modules/vitest/vitest.mjs')
  failed |= run([vitestBin, 'run', ...vitestFiles.map((f) => relative(root, join(root, f)))])
}
process.exit(failed ? 1 : 0)
