import { marked } from 'marked'
import { setLayerVisible } from './layers.js'

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function visibilityAt(config, index) {
  const visible = Object.fromEntries(config.layers.map((l) => [l.id, l.visible !== false]))
  for (const step of config.steps.slice(0, index + 1)) {
    for (const id of step.layers?.show ?? []) visible[id] = true
    for (const id of step.layers?.hide ?? []) visible[id] = false
  }
  return visible
}

function applyHighlight(map, config, data, highlight) {
  for (const id of Object.keys(data)) map.removeFeatureState({ source: id })
  if (!highlight) return
  const layer = config.layers.find((l) => l.id === highlight.layer)
  const collection = data[layer?.source]
  if (!collection) return
  for (const f of collection.features) {
    const match = highlight.ids
      ? highlight.ids.includes(f.ref)
      : [f.properties[highlight.field]].flat().some((v) => highlight.values.includes(String(v)))
    if (!match) map.setFeatureState({ source: layer.source, id: f.id }, { dim: true })
  }
}

function cameraPadding(canvas, panel) {
  const c = canvas.getBoundingClientRect()
  const p = panel.getBoundingClientRect()
  const padding = { left: 0, top: 0, right: 0, bottom: 0 }
  if (p.right <= c.left || p.top >= c.bottom || p.bottom <= c.top) return padding
  padding.left = p.right - c.left
  return padding
}

function element(tag, className, text) {
  const el = document.createElement(tag)
  if (className) el.className = className
  if (text) el.textContent = text
  return el
}

export function createNarrative(panel, rail, map, config, layers, data, { baseUrl, step = -1, locked, onLayersChange, onStepChange }) {
  const canvas = map.getContainer()
  let current = null
  let target = null
  let settle = null

  function renderCover() {
    const cover = element('header', 'cw-cover')
    cover.append(element('h1', null, config.title))
    return cover
  }

  function renderStep(s) {
    const section = element('section', 'cw-step')
    if (s.date) section.append(element('p', 'cw-step-meta', s.date))
    if (s.title) section.append(element('h2', null, s.title))
    if (s.image) {
      const figure = element('figure')
      const img = element('img')
      img.src = new URL(s.image.src, baseUrl)
      img.alt = s.image.alt
      figure.append(img)
      if (s.image.credit) figure.append(element('figcaption', null, s.image.credit))
      section.append(figure)
    }
    if (s.body) {
      const body = element('div', 'cw-step-body')
      body.innerHTML = marked.parse(s.body)
      for (const a of body.querySelectorAll('a')) Object.assign(a, { target: '_blank', rel: 'noopener' })
      for (const img of body.querySelectorAll('img')) img.src = new URL(img.getAttribute('src'), baseUrl)
      section.append(body)
    }
    return section
  }

  function render() {
    panel.replaceChildren(renderCover(), ...config.steps.map(renderStep))
    rail.replaceChildren(
      ...config.steps.map((s, i) => {
        const dot = element('button')
        dot.setAttribute('aria-label', s.title || `Step ${i + 1}`)
        dot.title = s.title ?? ''
        dot.onclick = () => goTo(i)
        return dot
      }),
    )
  }

  const sections = () => panel.querySelectorAll('.cw-step')

  function apply(index, instant) {
    if (index === current) return
    instant ||= current === null || reducedMotion()
    current = index
    const s = config.steps[index]

    sections().forEach((el, i) => el.classList.toggle('cw-active', i === index))
    rail.querySelectorAll('button').forEach((d, i) => {
      d.toggleAttribute('aria-current', i === index)
      d.classList.toggle('cw-passed', i < index)
    })

    const visible = visibilityAt(config, index)
    for (const { layer } of layers) setLayerVisible(map, layer, visible[layer.id])
    applyHighlight(map, config, data, s?.highlight)
    onLayersChange?.()

    const { center, zoom, pitch = 0, bearing = 0, duration = 2000 } = s?.camera ?? config.view ?? {}
    if (center?.length === 2 && typeof zoom === 'number')
      map.flyTo({ center, zoom, pitch, bearing, duration: instant ? 0 : duration, essential: true, padding: cameraPadding(canvas, panel) })
    onStepChange?.(s ?? null, index)
  }

  function activeFromScroll() {
    const line = panel.getBoundingClientRect().top + panel.clientHeight / 2
    let index = -1
    sections().forEach((el, i) => el.getBoundingClientRect().top <= line && (index = i))
    return index
  }

  function onScroll() {
    if (target !== null) {
      clearTimeout(settle)
      settle = setTimeout(() => (target = null), 150)
      return
    }
    apply(activeFromScroll())
  }

  function goTo(index, { instant = false } = {}) {
    index = Math.max(-1, Math.min(config.steps.length - 1, index))
    instant ||= current === null || reducedMotion()
    const el = index < 0 ? null : sections()[index]
    const top = el ? el.offsetTop - panel.clientHeight * 0.3 : 0
    if (Math.abs(panel.scrollTop - top) > 1) {
      target = index
      clearTimeout(settle)
      settle = setTimeout(() => (target = null), instant ? 50 : 1000)
      panel.scrollTo({ top, behavior: instant ? 'instant' : 'smooth' })
    }
    apply(index, instant)
  }

  const onKey = (e) => {
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) return
    if (e.key === 'ArrowRight') goTo((current ?? -1) + 1)
    if (e.key === 'ArrowLeft') goTo((current ?? 0) - 1)
  }

  const onWheel = (e) => {
    e.preventDefault()
    panel.scrollBy({ top: e.deltaY * (e.deltaMode === 1 ? 16 : 1), behavior: 'instant' })
  }
  let touchY = null
  const onTouchStart = (e) => (touchY = e.touches[0].clientY)
  const onTouchMove = (e) => {
    if (touchY === null) return
    panel.scrollBy({ top: touchY - e.touches[0].clientY, behavior: 'instant' })
    touchY = e.touches[0].clientY
  }

  panel.addEventListener('scroll', onScroll, { passive: true })
  canvas.addEventListener('wheel', onWheel, { passive: false })
  if (locked) {
    canvas.addEventListener('touchstart', onTouchStart, { passive: true })
    canvas.addEventListener('touchmove', onTouchMove, { passive: true })
  }
  window.addEventListener('keydown', onKey)
  render()
  goTo(step, { instant: true })

  return {
    goTo,
    setContent({ title, steps }) {
      Object.assign(config, structuredClone({ title, steps }))
      const index = Math.min(current ?? -1, config.steps.length - 1)
      render()
      current = null
      goTo(index, { instant: true })
    },
    destroy() {
      clearTimeout(settle)
      window.removeEventListener('keydown', onKey)
    },
  }
}
