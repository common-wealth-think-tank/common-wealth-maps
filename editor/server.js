import { readFile, writeFile, readdir, mkdir, cp } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, resolve, relative, dirname, sep } from 'node:path'
import { checkMap } from '../scripts/check.js'
import { formatJson } from './format.js'

const root = resolve(import.meta.dirname, '..')
const mapsDir = join(root, 'maps')
const templatesDir = join(import.meta.dirname, 'templates')
const RESERVED = new Set(['editor', 'assets', 'src', 'node_modules'])

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function mapDir(slug) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug ?? '')) throw new HttpError(400, 'Map names can only use a-z, 0-9 and -')
  return join(mapsDir, slug)
}

function within(base, path) {
  const full = resolve(base, path)
  if (!full.startsWith(base + sep)) throw new HttpError(400, `Invalid path: ${path}`)
  return full
}

async function body(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  return Buffer.concat(chunks)
}

async function listFiles(dir, base = dir) {
  const out = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...(await listFiles(full, base)))
    else out.push(relative(base, full).split(sep).join('/'))
  }
  return out
}

async function listMaps() {
  const maps = []
  for (const slug of await readdir(mapsDir)) {
    const path = join(mapsDir, slug, 'map.json')
    if (!existsSync(path)) continue
    try {
      const { title, type } = JSON.parse(await readFile(path, 'utf8'))
      maps.push({ slug, title, type })
    } catch {
      maps.push({ slug, title: slug, type: null })
    }
  }
  return maps
}

const routes = [
  ['GET', /^\/maps$/, () => listMaps()],

  [
    'POST',
    /^\/maps$/,
    async (req) => {
      const { slug, type } = JSON.parse(await body(req))
      const dir = mapDir(slug)
      if (RESERVED.has(slug)) throw new HttpError(400, `"${slug}" is reserved, choose another name`)
      if (existsSync(dir)) throw new HttpError(409, `A map called "${slug}" already exists`)
      const template = join(templatesDir, type === 'narrative' ? 'narrative' : 'marker')
      await cp(template, dir, { recursive: true })
      return { slug }
    },
  ],

  ['GET', /^\/maps\/([^/]+)$/, async (req, [slug]) => JSON.parse(await readFile(join(mapDir(slug), 'map.json'), 'utf8'))],

  [
    'PUT',
    /^\/maps\/([^/]+)$/,
    async (req, [slug]) => {
      const dir = mapDir(slug)
      const config = JSON.parse(await body(req))
      const result = await checkMap(dir, config)
      if (result.errors.length) throw new HttpError(422, result.errors.join('\n'))
      await writeFile(join(dir, 'map.json'), formatJson(config) + '\n')
      return result
    },
  ],

  ['POST', /^\/maps\/([^/]+)\/check$/, async (req, [slug]) => checkMap(mapDir(slug), JSON.parse(await body(req)))],

  ['GET', /^\/maps\/([^/]+)\/files$/, async (req, [slug]) => listFiles(mapDir(slug))],

  [
    'PUT',
    /^\/maps\/([^/]+)\/files$/,
    async (req, [slug], url) => {
      const path = url.searchParams.get('path')
      const full = within(mapDir(slug), path ?? '')
      await mkdir(dirname(full), { recursive: true })
      await writeFile(full, await body(req))
      return { path }
    },
  ],
]

export default function editorApi() {
  return {
    name: 'map-editor-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__editor', async (req, res) => {
        const url = new URL(req.url, 'http://localhost')
        const route = routes.find(([method, pattern]) => method === req.method && pattern.test(url.pathname))
        res.setHeader('Content-Type', 'application/json')
        try {
          if (!route) throw new HttpError(404, 'Not found')
          const params = route[1].exec(url.pathname).slice(1).map(decodeURIComponent)
          res.end(JSON.stringify((await route[2](req, params, url)) ?? {}))
        } catch (e) {
          res.statusCode = e.status ?? (e.code === 'ENOENT' ? 404 : 500)
          res.end(JSON.stringify({ error: e.message }))
        }
      })
    },
  }
}
