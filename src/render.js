import mapboxgl from 'mapbox-gl'
import { resolveColors, color, defaultTheme } from './theme.js'
import { csvToFeatures } from './csv.js'
import { addLayer, setLayerVisible } from './layers.js'
import { createPopup } from './popup.js'
import { createControls } from './controls.js'
import { createNarrative } from './narrative.js'

mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN

export async function loadData(config, baseUrl) {
  const data = {}
  await Promise.all(
    Object.entries(config.sources).map(async ([id, source]) => {
      if (source.tileset || !source.file) return
      const res = await fetch(new URL(source.file, baseUrl))
      if (!res.ok) throw new Error(`Could not load ${source.file}`)
      const text = await res.text()
      const collection = source.file.endsWith('.csv') ? csvToFeatures(text, source) : JSON.parse(text)
      collection.features.forEach((f, i) => {
        f.ref = f.id ?? i
        f.id = i
        f.properties ??= {}
      })
      data[id] = collection
    }),
  )
  return data
}

export async function renderMap(root, rawConfig, { baseUrl = location.href, data, step = -1, onStepChange } = {}) {
  const config = structuredClone(rawConfig)
  resolveColors(config)

  const classes = ['cw-map', `cw-theme-${config.theme ?? defaultTheme}`, `cw-type-${config.type}`, `cw-panel-${config.panel ?? 'overlay'}`, `cw-legend-${config.legendPosition ?? 'left'}`]
  root.classList.add(...classes)
  if (config.panelColors?.background) root.style.setProperty('--panel-bg', color(config.panelColors.background, config.theme))
  if (config.panelColors?.text) root.style.setProperty('--panel-text', color(config.panelColors.text, config.theme))
  if (config.popup?.background) root.style.setProperty('--popup-bg', color(config.popup.background, config.theme))
  if (config.popup?.text) root.style.setProperty('--popup-text', color(config.popup.text, config.theme))
  root.innerHTML = `
    <div class="cw-canvas"></div>
    <div class="cw-controls"></div>
    ${config.type === 'narrative' ? '<nav class="cw-rail" aria-label="Steps"></nav><div class="cw-narrative"></div>' : ''}`
  const el = (name) => root.querySelector(`.cw-${name}`)

  const map = new mapboxgl.Map({
    container: el('canvas'),
    style: config.basemap ?? 'mapbox://styles/mapbox/light-v11',
    center: config.view?.center ?? [0, 20],
    zoom: config.view?.zoom ?? 2,
    bounds: config.view?.bounds ?? undefined,
    projection: config.view?.projection,
    attributionControl: false,
    logoPosition: config.type === 'narrative' ? 'bottom-right' : 'bottom-left',
  })
  const narrativeType = config.type === 'narrative'
  const locked = narrativeType && (config.panel ?? 'overlay') === 'overlay' && !matchMedia('(max-width: 640px)').matches
  if (narrativeType) map.scrollZoom.disable()
  if (locked) for (const h of ['dragPan', 'boxZoom', 'dragRotate', 'keyboard', 'doubleClickZoom', 'touchZoomRotate', 'touchPitch']) map[h].disable()
  else map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), !narrativeType && config.legendPosition === 'right' ? 'top-left' : 'top-right')

  data ??= await loadData(config, baseUrl)
  data = structuredClone(data)

  try {
    await new Promise((resolve, reject) => {
      if (map.loaded()) return resolve()
      map.once('load', resolve)
      map.on('error', (e) => !map.isStyleLoaded() && reject(new Error(e.error?.message ?? 'The basemap style could not be loaded')))
    })
  } catch (e) {
    map.remove()
    root.innerHTML = ''
    root.classList.remove(...classes)
    throw e
  }

  for (const [id, source] of Object.entries(config.sources ?? {})) {
    map.addSource(id, source.tileset ? { type: 'vector', url: source.tileset } : { type: 'geojson', data: data[id] ?? { type: 'FeatureCollection', features: [] } })
  }

  const layers = config.layers.map((layer) => {
    layer.mapLayerIds = addLayer(map, layer, data[layer.source])
    if (config.type !== 'narrative') layer.visible = true
    else if (layer.kind === 'style' && layer.visible === undefined)
      layer.visible = layer.mapLayerIds.some((id) => map.getLayoutProperty(id, 'visibility') !== 'none')
    return { layer, mapLayerIds: layer.mapLayerIds }
  })
  for (const { layer } of layers) setLayerVisible(map, layer, layer.visible !== false)

  const controls = createControls(
    el('controls'),
    map,
    layers,
    data,
    config.type === 'narrative' ? {} : { title: config.showTitle && config.title, description: config.description },
  )
  if (config.popup) createPopup(map, config.popup, layers, data, controls)

  const narrative =
    config.type === 'narrative'
      ? createNarrative(el('narrative'), el('rail'), map, config, layers, data, { baseUrl, step, locked, onStepChange, onLayersChange: controls.update })
      : null

  return {
    map,
    layers,
    data,
    goToStep: (i) => narrative?.goTo(i),
    setContent: (content) => narrative?.setContent(content),
    destroy: () => {
      narrative?.destroy()
      map.remove()
      root.innerHTML = ''
      root.classList.remove(...classes)
      root.style.removeProperty('--panel-bg')
      root.style.removeProperty('--panel-text')
      root.style.removeProperty('--popup-bg')
      root.style.removeProperty('--popup-text')
    },
  }
}
