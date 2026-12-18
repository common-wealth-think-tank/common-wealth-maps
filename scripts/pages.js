import { readdirSync, existsSync, copyFileSync } from 'node:fs'
import { join } from 'node:path'

const dist = new URL('../dist', import.meta.url).pathname

for (const slug of readdirSync(dist)) {
  if (existsSync(join(dist, slug, 'map.json'))) copyFileSync(join(dist, 'index.html'), join(dist, slug, 'index.html'))
}
