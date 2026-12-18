import { useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { parseCsv } from '../../src/csv.js'
import { useEditor } from '../store.js'
import { Page, DetailHeader, Group, List, ListRow, Field, Row, TextInput, CommitInput, Select, MultiSelect, Button, UploadButton } from '../ui.jsx'

function useCsvHeaders(slug, file) {
  const [headers, setHeaders] = useState([])
  useEffect(() => {
    if (!file?.endsWith('.csv')) return setHeaders([])
    fetch(new URL(file, new URL(`/${slug}/`, location.origin)))
      .then((r) => r.text())
      .then((t) => setHeaders(parseCsv(t).headers))
      .catch(() => setHeaders([]))
  }, [slug, file])
  return headers
}

function renameSource(config, from, to) {
  const next = structuredClone(config)
  next.sources = Object.fromEntries(Object.entries(next.sources).map(([k, v]) => [k === from ? to : k, v]))
  for (const layer of next.layers) if (layer.source === from) layer.source = to
  return next
}

const kindOf = (source) => (source.tileset !== undefined ? 'Mapbox tileset' : source.file?.endsWith('.csv') ? 'CSV' : 'GeoJSON')

function SourceDetail({ id, onBack, onRename }) {
  const { slug, config, files, data, update, setConfig, upload } = useEditor()
  const source = config.sources[id]
  const headers = useCsvHeaders(slug, source.file)
  const path = (...p) => ['sources', id, ...p]
  const isCsv = source.file?.endsWith('.csv')
  const kind = source.tileset !== undefined ? 'tileset' : 'file'
  const dataFiles = files.filter((f) => /\.(csv|geojson)$/.test(f))
  const renames = Object.entries(source.rename ?? {})
  const count = data[id]?.features?.length
  const usedBy = config.layers.filter((l) => l.source === id).map((l) => l.id)

  const setFile = (file) => update(['sources', id], file?.endsWith('.csv') ? { file, columns: source.columns ?? { lat: '', lng: '' } } : { file })
  const setKind = (k) => (k === 'tileset' ? update(['sources', id], { tileset: 'mapbox://' }) : setFile(dataFiles[0] ?? ''))

  return (
    <>
      <DetailHeader
        back="All data"
        onBack={onBack}
        title={id}
        meta={[kindOf(source), count !== undefined && `${count} features`, usedBy.length && `used by ${usedBy.join(', ')}`].filter(Boolean).join('  ·  ')}
        actions={
          <Button
            variant="danger"
            onClick={() => {
              update(['sources', id], undefined)
              onBack()
            }}
          >
            <Trash2 className="size-3.5" /> Remove
          </Button>
        }
      />
      <div className="space-y-5">
        <Row>
          <Field label="Name" hint="Layers refer to this">
            <CommitInput
              mono
              value={id}
              onCommit={(name) => {
                if (config.sources[name]) return
                setConfig(renameSource(config, id, name))
                onRename(name)
              }}
            />
          </Field>
          <Field label="Type" hint="Use a tileset for very large data">
            <Select value={kind} onChange={setKind} options={[['file', 'CSV or GeoJSON file'], ['tileset', 'Mapbox tileset']]} />
          </Field>
        </Row>

        {kind === 'tileset' ? (
          <Field label="Tileset URL">
            <TextInput mono value={source.tileset} onChange={(v) => update(path('tileset'), v)} placeholder="mapbox://user.tileset" />
          </Field>
        ) : (
          <Field label="File" hint="Files in this map's folder. Data from another map can be typed in the JSON as ../map-name/file.csv">
            <div className="flex gap-2">
              <Select
                mono
                value={source.file}
                onChange={setFile}
                options={[...new Set([...dataFiles, source.file].filter(Boolean))]}
                placeholder="Choose a file"
              />
              <UploadButton accept=".csv,.geojson" onFile={async (f) => setFile(await upload(f))} />
            </div>
          </Field>
        )}

        {isCsv && (
          <Group title="Columns">
            <Row>
              <Field label="Latitude">
                <Select value={source.columns?.lat} onChange={(v) => update(path('columns', 'lat'), v ?? '')} options={headers} placeholder="Choose" />
              </Field>
              <Field label="Longitude">
                <Select value={source.columns?.lng} onChange={(v) => update(path('columns', 'lng'), v ?? '')} options={headers} placeholder="Choose" />
              </Field>
            </Row>
            <Field label="Columns with several values" hint="Comma-separated values in these columns become lists">
              <MultiSelect value={source.multiValue} onChange={(v) => update(path('multiValue'), v.length ? v : undefined)} options={headers} />
            </Field>
            <Field label="Short names" hint="Use a short name in place of a long column name">
              <div className="space-y-2">
                {renames.map(([col, short]) => (
                  <div key={col} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
                    <span className="truncate font-mono text-xs text-mid" title={col}>
                      {col}
                    </span>
                    <TextInput mono value={short} onChange={(v) => update(path('rename', col), v)} />
                    <Button
                      variant="danger"
                      onClick={() => update(path('rename'), renames.length > 1 ? Object.fromEntries(renames.filter(([c]) => c !== col)) : undefined)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                ))}
                <Select
                  value=""
                  onChange={(col) => col && update(path('rename', col), col.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''))}
                  options={headers.filter((h) => !source.rename?.[h])}
                  placeholder="Add a short name for…"
                />
              </div>
            </Field>
          </Group>
        )}
      </div>
    </>
  )
}

export default function SourcesSection() {
  const { config, data, update } = useEditor()
  const [open, setOpen] = useState(null)
  const sources = Object.entries(config.sources ?? {})

  if (open && config.sources?.[open]) return <SourceDetail id={open} onBack={() => setOpen(null)} onRename={setOpen} />

  const add = () => {
    let n = sources.length + 1
    while (config.sources?.[`data-${n}`]) n++
    update(['sources', `data-${n}`], { file: '' })
    setOpen(`data-${n}`)
  }

  return (
    <Page
      title="Data"
      intro="The files and tilesets this map draws from."
      actions={
        <Button onClick={add}>
          <Plus className="size-3.5" /> Add data
        </Button>
      }
    >
      <List empty="No data yet">
        {sources.map(([id, source]) => (
          <ListRow
            key={id}
            title={id}
            meta={[kindOf(source), source.file ?? source.tileset, data[id] && `${data[id].features.length} features`].filter(Boolean).join('  ·  ')}
            onClick={() => setOpen(id)}
          />
        ))}
      </List>
    </Page>
  )
}
