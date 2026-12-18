import { readFileSync, existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import Ajv from 'ajv'
import { parseCsv, isEmptyRow, toNumber } from '../src/csv.js'
import { isColor, themes } from '../src/theme.js'
import { styleLayerIds } from '../src/layers.js'
import { filterField } from '../src/controls.js'

const root = new URL('..', import.meta.url).pathname
const schema = JSON.parse(readFileSync(join(root, 'schema/map.schema.json'), 'utf8'))
const validateSchema = new Ajv({ allErrors: true, allowUnionTypes: true }).compile(schema)

const MAX_IMAGE_KB = 500

export async function checkMap(dir, config) {
  const errors = []
  const warnings = []
  if (!config) {
    try {
      config = JSON.parse(readFileSync(join(dir, 'map.json'), 'utf8'))
    } catch (e) {
      errors.push(`map.json is not valid JSON: ${e.message}`)
    }
  }

  if (config && !validateSchema(config)) {
    for (const e of validateSchema.errors) errors.push(`map.json${e.instancePath} ${e.message}`)
  }

  if (config && !errors.length) {
    const fields = {}
    const refs = {}
    for (const [id, source] of Object.entries(config.sources)) {
      if (source.tileset) continue
      const path = join(dir, source.file)
      if (!existsSync(path)) {
        errors.push(`${source.file}: file not found`)
        continue
      }
      const text = readFileSync(path, 'utf8')
      const result = source.file.endsWith('.csv')
        ? checkCsv(text, source, errors, warnings)
        : checkGeojson(text, source.file, errors)
      if (result) [fields[id], refs[id]] = [result.keys, result.refs]
    }

    const layerIds = new Set(config.layers.map((l) => l.id))
    const styleLayers = config.layers.some((l) => l.kind === 'style') ? await loadStyle(config.basemap, warnings) : null
    const theme = config.theme
    if (theme && !themes[theme]) errors.push(`theme: unknown theme "${theme}", use one of ${Object.keys(themes).join(', ')}`)
    const themeName = `the ${theme ?? 'common-wealth'} theme`

    for (const key of ['background', 'text'])
      if (config.popup?.[key] && !isColor(config.popup[key], theme))
        errors.push(`popup.${key}: unknown colour "${config.popup[key]}", use a name from ${themeName} or a hex value`)

    for (const [key, c] of Object.entries(config.panelColors ?? {}))
      if (!isColor(c, theme)) errors.push(`panelColors.${key}: unknown colour "${c}", use a name from ${themeName} or a hex value`)

    for (const layer of config.layers) {
      const layerColors = [layer.style?.color, layer.colorBy?.default, ...Object.values(layer.colorBy?.map ?? {})]
      for (const c of layerColors)
        if (c && !isColor(c, theme)) errors.push(`layer "${layer.id}": unknown colour "${c}", use a name from ${themeName} or a hex value`)
      if (layer.kind === 'style') {
        if (styleLayers) {
          const missing = styleLayers.check(layer)
          if (missing) errors.push(`layer "${layer.id}": ${missing}`)
        }
        continue
      }
      if (!config.sources[layer.source]) errors.push(`layer "${layer.id}": unknown source "${layer.source}"`)
      if (config.sources[layer.source]?.tileset && !layer.sourceLayer)
        errors.push(`layer "${layer.id}": tileset layers need a "sourceLayer"`)
      const known = fields[layer.source]
      if (!known) continue
      for (const f of [layer.colorBy?.field, layer.variantBy?.field, ...(layer.filterable ?? []).map(filterField)])
        if (f && !known.has(f)) errors.push(`layer "${layer.id}": unknown field "${f}"`)
    }

    if (config.type === 'narrative' && config.popup?.mode === 'sidebar') errors.push('popup: narrative maps can only use "tooltip"')

    const popupFields = new Set(Object.values(fields).flatMap((s) => [...s]))
    if (config.popup && popupFields.size) {
      const p = config.popup
      const templates = [p.title, p.subtitle, p.body, ...(p.fields ?? []).map((f) => f.value), ...(p.links ?? []).map((l) => l.href)]
      for (const t of templates)
        for (const [, name] of (t ?? '').matchAll(/\{([^}]+)\}/g))
          if (!popupFields.has(name)) errors.push(`popup: unknown field "{${name}}"`)
    }

    const stepIds = new Set()
    for (const step of config.steps ?? []) {
      if (stepIds.has(step.id)) errors.push(`step "${step.id}": id is used more than once`)
      stepIds.add(step.id)
      for (const id of [...(step.layers?.show ?? []), ...(step.layers?.hide ?? []), step.highlight?.layer])
        if (id && !layerIds.has(id)) errors.push(`step "${step.id}": unknown layer "${id}"`)
      const hl = step.highlight
      const hlLayer = config.layers.find((l) => l.id === hl?.layer)
      const hlSource = hlLayer?.source
      if (hlLayer && (hlLayer.kind === 'style' || config.sources[hlSource]?.tileset))
        errors.push(`step "${step.id}": highlight only works on CSV or GeoJSON layers`)
      else if (hl?.field && fields[hlSource] && !fields[hlSource].has(hl.field))
        errors.push(`step "${step.id}": unknown highlight field "${hl.field}"`)
      else if (hl?.ids && refs[hlSource])
        for (const ref of hl.ids)
          if (!refs[hlSource].has(ref)) errors.push(`step "${step.id}": no feature with id ${ref} in layer "${hl.layer}"`)
      const images = [step.image?.src, ...[...(step.body ?? '').matchAll(/!\[[^\]]*\]\(([^)\s]+)/g)].map((m) => m[1])]
      for (const src of images) {
        if (!src || /^https?:/.test(src)) continue
        const path = join(dir, src)
        if (!existsSync(path)) errors.push(`step "${step.id}": image ${src} not found`)
        else if (statSync(path).size > MAX_IMAGE_KB * 1024)
          warnings.push(`step "${step.id}": image ${src} is ${Math.round(statSync(path).size / 1024)} KB, keep images under ${MAX_IMAGE_KB} KB`)
      }
    }
  }
  return { errors, warnings }
}

function checkCsv(text, source, errors, warnings) {
  const { rows, headers } = parseCsv(text)
  const file = source.file
  const known = new Set([...headers, ...Object.values(source.rename ?? {})])

  for (const col of [source.columns.lat, source.columns.lng, ...(source.multiValue ?? []), ...Object.keys(source.rename ?? {})])
    if (!headers.includes(col)) errors.push(`${file}: missing column "${col}"`)
  const missing = [source.columns.lat, source.columns.lng, ...(source.multiValue ?? []), ...Object.keys(source.rename ?? {})].filter(
    (col) => !headers.includes(col),
  )
  if (missing.length) return { keys: known, refs: new Set() }
  let count = 0

  rows.forEach((row, i) => {
    if (isEmptyRow(row)) return
    const line = `${file} row ${i + 2}`
    const rawLat = (row[source.columns.lat] ?? '').trim()
    const rawLng = (row[source.columns.lng] ?? '').trim()
    if (!rawLat && !rawLng) return warnings.push(`${line}: no coordinates, will not be shown`)
    const lat = toNumber(rawLat)
    const lng = toNumber(rawLng)
    if (lat === null || lat < -90 || lat > 90) errors.push(`${line}: invalid latitude "${rawLat}"`)
    if (lng === null || lng < -180 || lng > 180) errors.push(`${line}: invalid longitude "${rawLng}"`)
    else if (lat !== null) count++
  })
  return { keys: known, refs: new Set(Array.from({ length: count }, (_, i) => i)) }
}

function checkGeojson(text, file, errors) {
  let data
  try {
    data = JSON.parse(text)
  } catch (e) {
    errors.push(`${file}: not valid JSON`)
    return
  }
  if (data.type !== 'FeatureCollection') {
    errors.push(`${file}: must be a FeatureCollection`)
    return
  }

  const crs = data.crs?.properties?.name
  if (crs && !/CRS84|4326/.test(crs)) {
    errors.push(`${file}: must be WGS84 (EPSG:4326), found ${crs}`)
    return
  }

  const keys = new Set()
  const refs = new Set(data.features.map((f, i) => f.id ?? i))
  let checked = false
  for (const feature of data.features) {
    for (const k of Object.keys(feature.properties ?? {})) keys.add(k)
    const [lng, lat] = firstCoordinate(feature.geometry?.coordinates) ?? []
    if (checked || lng === undefined) continue
    if (Math.abs(lng) > 180 || Math.abs(lat) > 90) {
      errors.push(`${file}: coordinates out of range (${lng}, ${lat}), must be WGS84 longitude/latitude`)
      checked = true
    }
  }
  return { keys, refs }
}

const styleCache = new Map()

async function fetchStyle(user, id, token) {
  const key = `${user}/${id}`
  const cached = styleCache.get(key)
  if (cached && Date.now() - cached.at < 60000) return cached.style
  const res = await fetch(`https://api.mapbox.com/styles/v1/${user}/${id}?access_token=${token}`)
  if (!res.ok) throw new Error(res.status)
  const style = await res.json()
  styleCache.set(key, { style, at: Date.now() })
  return style
}

async function loadStyle(basemap, warnings) {
  const match = /^mapbox:\/\/styles\/([^/]+)\/([^/?]+)/.exec(basemap ?? '')
  const token = process.env.VITE_MAPBOX_TOKEN ?? readEnv().VITE_MAPBOX_TOKEN
  if (!match || !token) {
    warnings.push('could not check Mapbox style layers (no basemap style or token)')
    return null
  }
  let style
  try {
    style = await fetchStyle(match[1], match[2], token)
  } catch (e) {
    warnings.push(`could not load the Mapbox style to check layers (${e.message})`)
    return null
  }
  return {
    check(layer) {
      if (layer.styleLayers) {
        const missing = layer.styleLayers.filter((id) => !style.layers.some((l) => l.id === id))
        return missing.length ? `not in the Mapbox style: ${missing.join(', ')}` : null
      }
      if (!styleLayerIds(style, layer).length) return `no layers in a Mapbox style folder called "${layer.styleGroup}"`
      return null
    },
  }
}

function readEnv() {
  const path = join(root, '.env')
  if (!existsSync(path)) return {}
  return Object.fromEntries(
    readFileSync(path, 'utf8')
      .split('\n')
      .map((line) => line.match(/^\s*([\w.]+)\s*=\s*(.*)\s*$/))
      .filter(Boolean)
      .map(([, k, v]) => [k, v.replace(/^['"]|['"]$/g, '')]),
  )
}

function firstCoordinate(coords) {
  while (Array.isArray(coords) && Array.isArray(coords[0])) coords = coords[0]
  return coords
}
