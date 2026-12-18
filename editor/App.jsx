import { useEffect, useState } from 'react'
import { Plus, ExternalLink } from 'lucide-react'
import { api } from './api.js'
import { useEditor, isDirty } from './store.js'
import { Button, Select, TextInput } from './ui.jsx'
import Preview from './Preview.jsx'
import JsonTab from './JsonTab.jsx'
import MapSection from './sections/MapSection.jsx'
import SourcesSection from './sections/SourcesSection.jsx'
import LayersSection from './sections/LayersSection.jsx'
import PopupSection from './sections/PopupSection.jsx'
import StepsSection from './sections/StepsSection.jsx'

const PAGES = [
  ['map', 'Map', MapSection],
  ['steps', 'Steps', StepsSection],
  ['layers', 'Layers', LayersSection],
  ['data', 'Data', SourcesSection],
  ['popup', 'Popup', PopupSection],
  ['json', 'JSON', JsonTab],
]

function NewMap({ onCreated, onCancel }) {
  const [slug, setSlug] = useState('')
  const [type, setType] = useState('marker')
  const [error, setError] = useState(null)
  const create = async () => {
    try {
      await api.createMap(slug, type)
      onCreated(slug)
    } catch (e) {
      setError(e.message)
    }
  }
  return (
    <div className="mt-4 space-y-3 border-l-2 border-ink bg-white/60 p-4">
      <p className="font-mono text-xs">New map</p>
      <TextInput
        mono
        value={slug}
        onChange={(v) => setSlug(v.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
        placeholder="map-name, used in the web address"
        autoFocus
      />
      <Select
        value={type}
        onChange={setType}
        options={[
          ['marker', 'Marker map'],
          ['narrative', 'Narrative map'],
        ]}
      />
      {error && <p className="text-xs text-red-700">{error}</p>}
      <div className="flex gap-2">
        <Button variant="primary" disabled={!slug} onClick={create}>
          Create
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

function Problems() {
  const { errors, warnings, saveError } = useEditor()
  if (!errors.length && !warnings.length && !saveError) return null
  return (
    <div className="max-h-44 shrink-0 space-y-1.5 overflow-auto border-t border-line bg-black/[0.03] px-6 py-3 text-xs">
      {saveError && <p className="whitespace-pre-line text-red-700">Not saved: {saveError}</p>}
      {errors.map((e) => (
        <p key={e} className="border-l-2 border-red-700 pl-2 text-ink">
          {e}
        </p>
      ))}
      {warnings.map((w) => (
        <p key={w} className="border-l-2 border-[#EBEB82] pl-2 text-mid">
          {w}
        </p>
      ))}
    </div>
  )
}

export default function App() {
  const state = useEditor()
  const { slug, config, saving, errors, open, save, setCheck } = state
  const dirty = isDirty(state)
  const [maps, setMaps] = useState([])
  const [creating, setCreating] = useState(false)
  const [page, setPage] = useState('map')

  const loadMaps = () => api.listMaps().then(setMaps)
  useEffect(() => {
    loadMaps()
    const initial = decodeURIComponent(location.hash.slice(1))
    if (initial)
      open(initial)
        .then(() => setPage(useEditor.getState().config.type === 'narrative' ? 'steps' : 'map'))
        .catch(() => {})
  }, [])

  const configJson = config ? JSON.stringify(config) : null
  useEffect(() => {
    if (!config) return
    const timer = setTimeout(
      () =>
        api
          .checkMap(slug, config)
          .then(setCheck)
          .catch(() => {}),
      500,
    )
    return () => clearTimeout(timer)
  }, [configJson])

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault()
        const s = useEditor.getState()
        if (isDirty(s) && !s.errors.length) s.save().then(loadMaps)
      }
    }
    const onLeave = (e) => isDirty(useEditor.getState()) && e.preventDefault()
    window.addEventListener('keydown', onKey)
    window.addEventListener('beforeunload', onLeave)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('beforeunload', onLeave)
    }
  }, [])

  const switchMap = async (next) => {
    if (!next || next === slug) return
    if (dirty && !confirm('You have unsaved changes. Switch map anyway?')) return
    await open(next)
    const { config: c } = useEditor.getState()
    setPage(c.type === 'narrative' ? 'steps' : 'map')
  }

  const pages = PAGES.filter(([key]) => key !== 'steps' || config?.type === 'narrative')
  const current = pages.find(([key]) => key === page) ?? pages[0]
  const PageComponent = current[2]

  return (
    <div className="flex h-screen bg-white text-ink antialiased">
      <aside className="flex w-[520px] shrink-0 border-r border-line bg-tan">
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="border-b border-line px-6 pb-4 pt-5">
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <Select mono value={slug} onChange={switchMap} options={maps.map((m) => [m.slug, m.slug])} placeholder="Choose a map" />
              </div>
              <Button onClick={() => setCreating(!creating)}>
                <Plus className="size-3.5" /> New map
              </Button>
            </div>
            {creating && (
              <NewMap
                onCancel={() => setCreating(false)}
                onCreated={async (s) => {
                  setCreating(false)
                  await loadMaps()
                  await switchMap(s)
                }}
              />
            )}
            {config && (
              <div className="mt-4 flex items-end justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-mono text-[11px] text-mid">{config.type === 'narrative' ? 'Narrative map' : 'Marker map'}</p>
                  <h1 className="truncate text-[20px] leading-tight">{config.title || slug}</h1>
                  <a href={`/${slug}/`} target="_blank" className="inline-flex items-center gap-1 font-mono text-[11px] text-accent hover:underline">
                    /{slug}/ <ExternalLink className="size-3" />
                  </a>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="font-mono text-[11px] text-mid">{errors.length ? `${errors.length} to fix` : dirty ? 'Unsaved · ⌘S' : 'All saved'}</span>
                  <Button variant="primary" disabled={!dirty || saving || errors.length > 0} onClick={() => save().then(loadMaps)}>
                    {saving ? 'Saving…' : 'Save'}
                  </Button>
                </div>
              </div>
            )}
          </header>

          {config && (
            <nav className="flex shrink-0 gap-5 border-b border-line px-6">
              {pages.map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setPage(key)}
                  className={`-mb-px border-b-2 py-2.5 font-ui text-[13px] font-medium transition-colors ${
                    current[0] === key ? 'border-ink text-ink' : 'border-transparent text-mid hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>
          )}

          {config ? (
            <main className={`min-h-0 flex-1 px-6 py-6 ${current[0] === 'json' ? 'overflow-hidden' : 'overflow-auto'}`}>
              <div className={current[0] === 'json' ? 'h-full' : 'pb-16'}>
                <PageComponent key={`${slug}-${current[0]}`} />
              </div>
            </main>
          ) : (
            <p className="px-6 py-8 text-mid">Choose a map, or make a new one.</p>
          )}
          {config && <Problems />}
        </div>
      </aside>

      <div className="relative flex-1 bg-paper">{config && <Preview key={slug} />}</div>
    </div>
  )
}
