import { readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { checkMap } from './check.js'

const mapsDir = new URL('../maps', import.meta.url).pathname
let errorCount = 0
let warningCount = 0

for (const slug of readdirSync(mapsDir)) {
  const dir = join(mapsDir, slug)
  if (!existsSync(join(dir, 'map.json'))) continue
  const { errors, warnings } = await checkMap(dir)

  if (errors.length || warnings.length) {
    console.log(`\n${slug}`)
    for (const e of errors) console.log(`  ✗ ${e}`)
    for (const w of warnings) console.log(`  ! ${w}`)
  } else {
    console.log(`✓ ${slug}`)
  }
  errorCount += errors.length
  warningCount += warnings.length
}

console.log(`\n${errorCount} errors, ${warningCount} warnings`)
if (errorCount) process.exit(1)
