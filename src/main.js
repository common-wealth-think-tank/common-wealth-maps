import 'mapbox-gl/dist/mapbox-gl.css'
import '@fontsource/jetbrains-mono/300.css'
import '@fontsource/jetbrains-mono/500.css'
import './style.css'
import '../themes/themes.css'
import { renderMap } from './render.js'
import maps from 'virtual:maps'

const root = document.getElementById('app')

if (location.pathname === '/') renderIndex()
else if (!location.pathname.endsWith('/')) location.replace(location.pathname.replace(/\/index\.html$/, '') + '/' + location.search + location.hash)
else init().catch((e) => (root.textContent = e.message))

async function init() {
  const res = await fetch('map.json')
  if (!res.ok) throw new Error('No map found at this address')
  const config = await res.json()
  document.title = config.title

  const stepId = decodeURIComponent(location.hash.slice(1))
  const step = config.steps?.findIndex((s) => s.id === stepId) ?? -1
  await renderMap(root, config, {
    step,
    onStepChange: (s) => history.replaceState(null, '', s ? `#${encodeURIComponent(s.id)}` : location.pathname),
  })
}

function renderIndex() {
  document.title = 'Common Wealth Maps'
  root.className = 'cw-index'
  root.innerHTML = '<h1>Common Wealth Maps</h1><ul></ul>'
  const link = (href, text) => Object.assign(document.createElement('a'), { href, textContent: text })
  for (const { slug, title, type } of maps) {
    const li = document.createElement('li')
    const name = Object.assign(document.createElement('span'), { className: 'title', textContent: title })
    const meta = Object.assign(document.createElement('span'), { className: 'meta', textContent: `(${type === 'narrative' ? 'Narrative' : 'Marker'})` })
    name.append(' ', meta)
    const links = Object.assign(document.createElement('span'), { className: 'links' })
    links.append(link(`/${slug}/`, 'View'))
    if (import.meta.env.DEV) links.append(link(`/editor/#${slug}`, 'Edit'))
    li.append(name, links)
    root.querySelector('ul').append(li)
  }
}
