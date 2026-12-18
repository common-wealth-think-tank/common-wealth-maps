const DEFAULT_COLOR = '#333333'

export function colorFor(layer, properties) {
  const { colorBy, style } = layer
  if (!colorBy) return style?.color ?? DEFAULT_COLOR
  const values = [properties[colorBy.field]].flat()
  const match = values.find((v) => colorBy.map[v])
  return match ? colorBy.map[match] : (colorBy.default ?? style?.color ?? DEFAULT_COLOR)
}

function isHollow(layer, properties) {
  const { variantBy } = layer
  if (!variantBy) return false
  return [properties[variantBy.field]].flat().some((v) => variantBy.hollow.includes(String(v)))
}

function colorExpression(layer) {
  if (!layer.colorBy) return layer.style?.color ?? DEFAULT_COLOR
  const pairs = Object.entries(layer.colorBy.map).flat()
  return ['match', ['get', layer.colorBy.field], ...pairs, layer.colorBy.default ?? DEFAULT_COLOR]
}

export function decorate(layer, collection) {
  for (const f of collection.features) {
    f.properties ??= {}
    f.properties._color = colorFor(layer, f.properties)
    f.properties._hollow = isHollow(layer, f.properties)
  }
}

const DIMMED = 0.15

function dim(value) {
  return ['case', ['boolean', ['feature-state', 'dim'], false], DIMMED * value, value]
}

export function styleLayerIds(style, layer) {
  if (layer.styleLayers) return layer.styleLayers.filter((id) => style.layers.some((l) => l.id === id))
  const groups = style.metadata?.['mapbox:groups'] ?? {}
  const groupIds = Object.keys(groups).filter((g) => groups[g].name === layer.styleGroup)
  return style.layers.filter((l) => groupIds.includes(l.metadata?.['mapbox:group'])).map((l) => l.id)
}

export function addLayer(map, layer, collection) {
  if (layer.kind === 'style') {
    const ids = styleLayerIds(map.getStyle(), layer)
    if (!ids.length) console.warn(`Layer "${layer.id}": no matching layers in the Mapbox style`)
    return ids
  }

  const color = collection ? ['get', '_color'] : colorExpression(layer)
  const base = { source: layer.source, ...(layer.sourceLayer && { 'source-layer': layer.sourceLayer }) }
  const opacity = layer.style?.opacity

  if (collection) {
    decorate(layer, collection)
    map.getSource(layer.source).setData(collection)
  }

  if (layer.kind === 'marker') {
    map.addLayer({
      ...base,
      id: layer.id,
      type: 'circle',
      paint: {
        'circle-radius': layer.style?.radius ?? 6,
        'circle-color': color,
        'circle-opacity': ['case', ['boolean', ['get', '_hollow'], false], 0, dim(opacity ?? 0.9)],
        'circle-stroke-color': ['case', ['boolean', ['get', '_hollow'], false], color, '#ffffff'],
        'circle-stroke-opacity': dim(1),
        'circle-stroke-width': 1.5,
      },
    })
    return [layer.id]
  }

  if (layer.kind === 'fill') {
    map.addLayer({ ...base, id: layer.id, type: 'fill', paint: { 'fill-color': color, 'fill-opacity': dim(opacity ?? 0.5) } })
    map.addLayer({
      ...base,
      id: `${layer.id}-outline`,
      type: 'line',
      paint: { 'line-color': color, 'line-width': 0.75, 'line-opacity': dim(1) },
    })
    return [layer.id, `${layer.id}-outline`]
  }

  map.addLayer({
    ...base,
    id: layer.id,
    type: 'line',
    paint: { 'line-color': color, 'line-width': layer.style?.width ?? 2, 'line-opacity': dim(opacity ?? 1) },
  })
  return [layer.id]
}

export function setLayerVisible(map, layer, visible) {
  for (const id of layer.mapLayerIds ?? [layer.id])
    if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none')
}

export function isLayerVisible(map, layer) {
  return (layer.mapLayerIds ?? [layer.id]).some((id) => map.getLayer(id) && map.getLayoutProperty(id, 'visibility') !== 'none')
}
