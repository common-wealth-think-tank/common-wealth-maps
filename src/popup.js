import mapboxgl from 'mapbox-gl'

export function fill(template, properties) {
  if (!template) return ''
  return template.replace(/\{([^}]+)\}/g, (_, name) => [properties[name] ?? ''].flat().join(', ')).trim()
}

function escape(s = '') {
  return String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
}

function render(popup, properties) {
  const title = fill(popup.title, properties)
  const subtitle = fill(popup.subtitle, properties)
  const body = fill(popup.body, properties)
  const fields = (popup.fields ?? [])
    .map((f) => [f.label, fill(f.value, properties)])
    .filter(([, v]) => v)
    .map(([k, v]) => `<dt>${escape(k)}</dt><dd>${escape(v)}</dd>`)
    .join('')
  const links = (popup.links ?? [])
    .map((l) => [l.label, fill(l.href, properties)])
    .filter(([, href]) => /^https?:\/\//.test(href))
    .map(([label, href]) => `<a href="${escape(href)}" target="_blank" rel="noopener">${escape(label)}</a>`)
    .join('')

  return `
    ${title ? `<h2>${escape(title)}</h2>` : ''}
    ${subtitle ? `<p class="subtitle">${escape(subtitle)}</p>` : ''}
    ${body ? `<p>${escape(body)}</p>` : ''}
    ${fields ? `<dl>${fields}</dl>` : ''}
    ${links ? `<p class="links">${links}</p>` : ''}`
}

export function createPopup(map, popup, layers, data, panel) {
  const targets = layers.filter(({ layer }) => layer.kind === 'marker' && data[layer.source])
  const tooltip = new mapboxgl.Popup({ maxWidth: '320px', offset: 10 })
  const ids = targets.map(({ layer }) => layer.id)

  map.on('click', (e) => {
    const feature = ids.length ? map.queryRenderedFeatures(e.point, { layers: ids })[0] : null
    if (!feature) return popup.mode === 'sidebar' && panel.hideDetails()
    const { layer } = targets.find(({ layer }) => layer.id === feature.layer.id)
    const properties = data[layer.source].features[feature.id]?.properties ?? feature.properties
    const html = render(popup, properties)
    if (popup.mode === 'sidebar') panel.showDetails(html)
    else tooltip.setLngLat(feature.geometry.coordinates).setHTML(html).addTo(map)
  })

  for (const id of ids) {
    map.on('mouseenter', id, () => (map.getCanvas().style.cursor = 'pointer'))
    map.on('mouseleave', id, () => (map.getCanvas().style.cursor = ''))
  }
}
