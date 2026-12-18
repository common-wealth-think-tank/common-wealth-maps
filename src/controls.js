import { marked } from 'marked'
import { isLayerVisible } from './layers.js'

function el(tag, attrs = {}, children = []) {
  const node = Object.assign(document.createElement(tag), attrs)
  node.append(...children)
  return node
}

function swatch(color, hollow = false) {
  return el('span', {
    className: 'swatch',
    style: hollow ? `border-color:${color}` : `background:${color};border-color:${color}`,
  })
}

function legendEntries(layer) {
  if (layer.colorBy) return Object.entries(layer.colorBy.map).map(([label, color]) => el('li', {}, [swatch(color), label]))
  return []
}

export const filterField = (filter) => (typeof filter === 'string' ? filter : filter.field)

function filterControls(map, layer, collection) {
  const all = collection.features
  const chosen = new Map()

  const apply = () => {
    const active = [...chosen].filter(([, values]) => values.size)
    const features = all.filter((f) => active.every(([field, values]) => [f.properties[field]].flat().some((v) => values.has(String(v)))))
    map.getSource(layer.source).setData({ ...collection, features })
  }

  return layer.filterable.map((filter) => {
    const field = filterField(filter)
    const values = [...new Set(all.flatMap((f) => [f.properties[field]].flat()).filter((v) => v != null && v !== '').map(String))].sort()
    const selected = new Set()
    chosen.set(field, selected)

    if (filter.display === 'tags') {
      const tags = values.map((v) => {
        const tag = el('button', { type: 'button', className: 'tag', textContent: v })
        tag.setAttribute('aria-pressed', 'false')
        tag.onclick = () => {
          selected.has(v) ? selected.delete(v) : selected.add(v)
          tag.setAttribute('aria-pressed', String(selected.has(v)))
          apply()
        }
        return tag
      })
      return el('div', { className: 'tags', role: 'group', ariaLabel: field }, [el('p', { textContent: field }), ...tags])
    }

    const select = el('select', { name: field, ariaLabel: field }, [
      el('option', { value: '', textContent: `All ${field}` }),
      ...values.map((v) => el('option', { value: v, textContent: v })),
    ])
    select.onchange = () => {
      selected.clear()
      if (select.value) selected.add(select.value)
      apply()
    }
    return select
  })
}

export function createControls(container, map, layers, data, { title, description } = {}) {
  const legend = el('div', { className: 'legend' })
  const details = el('div', { className: 'details', hidden: true })
  container.append(legend, details)

  const header = title || description ? el('header', { className: 'intro' }) : null
  if (title) header.append(el('h1', { textContent: title }))
  if (description) header.append(el('div', { className: 'description', innerHTML: marked.parse(description) }))
  if (header) legend.append(header)

  const sections = new Map()
  const items = layers
    .filter(({ layer }) => layer.legend)
    .map(({ layer }) => {
      const label = typeof layer.legend === 'string' ? layer.legend : layer.id
      const color = layer.colorBy ? null : (layer.style?.color ?? '#444')
      const header = el('div', { className: 'layer' }, [
        ...(color ? [swatch(color)] : []),
        label,
      ])
      const entries = legendEntries(layer)
      const hollow = layer.variantBy
        ? [el('li', { className: 'note' }, [swatch('#666', true), layer.variantBy.label || layer.variantBy.hollow.join(' / ')])]
        : []
      const filters = layer.filterable && data[layer.source] ? filterControls(map, layer, data[layer.source]) : []

      const section = el('section', {}, [
        header,
        ...(entries.length || hollow.length ? [el('ul', {}, [...entries, ...hollow])] : []),
        ...(filters.length ? [el('div', { className: 'filters' }, filters)] : []),
      ])
      sections.set(layer.id, { layer, section })
      return section
    })

  legend.append(...items)

  let shown = 0
  const refresh = () => {
    container.hidden = details.hidden && shown === 0 && !header
  }

  const update = () => {
    shown = 0
    for (const { layer, section } of sections.values()) {
      section.hidden = !isLayerVisible(map, layer)
      if (!section.hidden) shown++
    }
    refresh()
  }

  const hideDetails = () => {
    details.hidden = true
    details.innerHTML = ''
    refresh()
  }

  const showDetails = (html) => {
    details.innerHTML = html
    details.hidden = false
    refresh()
    container.scrollTop = details.offsetTop
  }

  update()
  return { update, showDetails, hideDetails }
}
