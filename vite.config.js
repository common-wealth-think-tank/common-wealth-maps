import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import editorApi from './editor/server.js'

function mapList() {
  const id = 'virtual:maps'
  return {
    name: 'map-list',
    resolveId: (source) => (source === id ? '\0' + id : null),
    load(source) {
      if (source !== '\0' + id) return
      const maps = readdirSync('maps')
        .filter((slug) => existsSync(`maps/${slug}/map.json`))
        .map((slug) => {
          this.addWatchFile(resolve(`maps/${slug}/map.json`))
          const { title, type } = JSON.parse(readFileSync(`maps/${slug}/map.json`, 'utf8'))
          return { slug, title: title || slug, type }
        })
      return `export default ${JSON.stringify(maps)}`
    },
  }
}

export default defineConfig({
  publicDir: 'maps',
  plugins: [react(), tailwindcss(), editorApi(), mapList()],
  build: { chunkSizeWarningLimit: 2500 },
})
