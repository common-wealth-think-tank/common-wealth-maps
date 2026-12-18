import { useState } from 'react'
import { ArrowUp, ArrowDown, Plus, Trash2, Eye, EyeOff } from 'lucide-react'
import { useEditor, fieldsOf, valuesOf } from '../store.js'
import { filterField } from '../../src/controls.js'
import {
  Page,
  DetailHeader,
  Group,
  List,
  ListRow,
  Field,
  Row,
  TextInput,
  CommitInput,
  NumberInput,
  Select,
  MultiSelect,
  Button,
  ColorPicker,
  Swatch,
} from '../ui.jsx'

const KINDS = { marker: 'Markers', fill: 'Filled shapes', line: 'Lines', style: 'From the Mapbox style' }

function styleInfo(map) {
  const style = map?.getStyle()
  if (!style) return { layers: [], groups: [] }
  const groups = Object.values(style.metadata?.['mapbox:groups'] ?? {}).map((g) => g.name)
  return { layers: style.layers.map((l) => l.id), groups: [...new Set(groups)] }
}

function ColorBy({ layer, path }) {
  const { data, update } = useEditor()
  const fields = fieldsOf(data, layer.source)
  const colorBy = layer.colorBy
  const values = colorBy ? valuesOf(data, layer.source, colorBy.field) : []

  return (
    <Field label="Colour by" hint={colorBy ? 'Values without a colour use the default' : undefined}>
      <Select
        value={colorBy?.field}
        onChange={(field) => update(path('colorBy'), field ? { field, map: {}, default: colorBy?.default ?? 'mid-grey' } : undefined)}
        options={fields.map((f) => [f, `Field: ${f}`])}
        placeholder="One colour for everything"
      />
      {colorBy && (
        <div className="mt-3 border-t border-line">
          {[...values, null].map((v) => (
            <div key={v ?? '__default'} className="border-b border-line py-2">
              <div className={`mb-1.5 truncate text-sm ${v === null ? 'text-mid italic' : ''}`} title={v ?? ''}>
                {v ?? 'Default'}
              </div>
              <ColorPicker
                value={v === null ? colorBy.default : colorBy.map[v]}
                onChange={(c) => update(v === null ? path('colorBy', 'default') : path('colorBy', 'map', v), c)}
              />
            </div>
          ))}
        </div>
      )}
    </Field>
  )
}

function LayerDetail({ index, onBack }) {
  const { config, data, preview, update, setConfig } = useEditor()
  const layer = config.layers[index]
  const path = (...p) => ['layers', index, ...p]
  const sources = Object.keys(config.sources ?? {})
  const source = config.sources?.[layer.source]
  const isData = layer.kind !== 'style'
  const fields = fieldsOf(data, layer.source)
  const style = styleInfo(preview?.map)
  const legendMode = layer.legend === undefined || layer.legend === false ? 'none' : layer.legend === true ? 'id' : 'text'

  const rename = (id) => {
    if (config.layers.some((l) => l.id === id)) return
    const next = structuredClone(config)
    next.layers[index].id = id
    for (const step of next.steps ?? []) {
      for (const key of ['show', 'hide']) if (step.layers?.[key]) step.layers[key] = step.layers[key].map((l) => (l === layer.id ? id : l))
      if (step.highlight?.layer === layer.id) step.highlight.layer = id
    }
    setConfig(next)
  }

  const setKind = (kind) => {
    const { id, legend, visible, style: s } = layer
    const base = { id, kind, ...(legend !== undefined && { legend }), ...(visible !== undefined && { visible }), ...(s && { style: s }) }
    update(path(), kind === 'style' ? { ...base, styleLayers: [] } : { ...base, source: layer.source ?? sources[0] ?? '' })
  }

  return (
    <>
      <DetailHeader
        back="All layers"
        onBack={onBack}
        title={layer.id}
        meta={KINDS[layer.kind]}
        actions={
          <Button
            variant="danger"
            onClick={() => {
              update(path(), undefined)
              onBack()
            }}
          >
            <Trash2 className="size-3.5" /> Remove
          </Button>
        }
      />
      <div className="space-y-5">
        <Row>
          <Field label="Name">
            <CommitInput mono value={layer.id} onCommit={rename} />
          </Field>
          <Field label="Draw as">
            <Select value={layer.kind} onChange={setKind} options={Object.entries(KINDS)} />
          </Field>
        </Row>

        {isData ? (
          <Row>
            <Field label="Data">
              <Select mono value={layer.source} onChange={(v) => update(path('source'), v ?? '')} options={sources} placeholder="Choose" />
            </Field>
            {source?.tileset && (
              <Field label="Tileset layer">
                <TextInput mono value={layer.sourceLayer} onChange={(v) => update(path('sourceLayer'), v)} />
              </Field>
            )}
          </Row>
        ) : (
          <>
            <Field label="Use">
              <Select
                value={layer.styleGroup !== undefined ? 'group' : 'layers'}
                onChange={(v) => {
                  const next = structuredClone(layer)
                  delete next.styleLayers
                  delete next.styleGroup
                  if (v === 'group') next.styleGroup = style.groups[0] ?? ''
                  else next.styleLayers = []
                  update(path(), next)
                }}
                options={[['layers', 'Individual style layers'], ['group', 'A folder of style layers']]}
              />
            </Field>
            {layer.styleGroup !== undefined ? (
              <Field label="Folder">
                <Select value={layer.styleGroup} onChange={(v) => update(path('styleGroup'), v ?? '')} options={style.groups} placeholder="Choose" />
              </Field>
            ) : (
              <Field label="Style layers">
                <MultiSelect value={layer.styleLayers} onChange={(v) => update(path('styleLayers'), v)} options={style.layers} empty="Waiting for the preview to load the style" />
              </Field>
            )}
          </>
        )}

        <Group title="Legend">
          <Field label="Legend">
            <div className="flex gap-2">
              <Select
                value={legendMode}
                onChange={(m) => update(path('legend'), m === 'id' ? true : m === 'text' ? layer.id : undefined)}
                options={[['none', 'Not in the legend'], ['id', 'Use the layer name'], ['text', 'Use a label']]}
              />
              {legendMode === 'text' && <TextInput value={layer.legend} onChange={(v) => update(path('legend'), v || layer.id)} />}
            </div>
          </Field>
        </Group>

        <Group title="Appearance">
          {(!layer.colorBy || !isData) && (
            <Field label={isData ? 'Colour' : 'Colour in the legend'}>
              <ColorPicker value={layer.style?.color} onChange={(c) => update(path('style', 'color'), c)} />
            </Field>
          )}
          {isData && (
            <>
              <ColorBy layer={layer} path={path} />
              <Row>
                <Field label="Opacity">
                  <NumberInput value={layer.style?.opacity} onChange={(v) => update(path('style', 'opacity'), v)} min={0} max={1} step={0.05} placeholder="Default" />
                </Field>
                {layer.kind === 'marker' && (
                  <Field label="Marker size">
                    <NumberInput value={layer.style?.radius} onChange={(v) => update(path('style', 'radius'), v)} min={1} step={1} placeholder="6" />
                  </Field>
                )}
                {layer.kind === 'line' && (
                  <Field label="Line width">
                    <NumberInput value={layer.style?.width} onChange={(v) => update(path('style', 'width'), v)} min={0.5} step={0.5} placeholder="2" />
                  </Field>
                )}
              </Row>
            </>
          )}
        </Group>

        {layer.kind === 'marker' && (
          <Group title="Markers">
            <Field label="Outline markers" hint="Draw some markers as rings instead of dots, e.g. for approximate locations. Choose the column to base it on.">
              <Select
                value={layer.variantBy?.field}
                onChange={(field) => update(path('variantBy'), field ? { field, hollow: [] } : undefined)}
                options={fields}
                placeholder="Off"
              />
            </Field>
            {layer.variantBy && (
              <div className="space-y-4 border-l-2 border-line pl-4">
                <Field label="Outline when the value is">
                  <MultiSelect
                    value={layer.variantBy.hollow}
                    onChange={(v) => update(path('variantBy', 'hollow'), v)}
                    options={valuesOf(data, layer.source, layer.variantBy.field)}
                  />
                </Field>
                <Field label="Label in the legend">
                  <TextInput value={layer.variantBy.label} onChange={(v) => update(path('variantBy', 'label'), v || undefined)} placeholder={layer.variantBy.hollow.join(' / ') || 'e.g. Approximate location'} />
                </Field>
              </div>
            )}
            {config.type !== 'narrative' && (
              <Field label="Filters" hint="Readers can narrow the markers by these columns">
                <MultiSelect
                  value={(layer.filterable ?? []).map(filterField)}
                  onChange={(v) => update(path('filterable'), v.length ? v.map((f) => layer.filterable?.find((x) => filterField(x) === f) ?? f) : undefined)}
                  options={fields}
                />
                {layer.filterable?.length > 0 && (
                  <div className="mt-3 space-y-2 border-l-2 border-line pl-4">
                    {layer.filterable.map((filter, j) => (
                      <div key={filterField(filter)} className="grid grid-cols-2 items-center gap-3">
                        <span className="truncate text-sm">{filterField(filter)}</span>
                        <Select
                          value={filter.display ?? 'dropdown'}
                          onChange={(d) => update(path('filterable', j), d === 'tags' ? { field: filterField(filter), display: 'tags' } : filterField(filter))}
                          options={[['dropdown', 'Dropdown'], ['tags', 'Tags']]}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </Field>
            )}
          </Group>
        )}
      </div>
    </>
  )
}

export default function LayersSection() {
  const { config, update, setConfig } = useEditor()
  const narrative = config.type === 'narrative'
  const [open, setOpen] = useState(null)
  const layers = config.layers ?? []

  if (open !== null && layers[open]) return <LayerDetail index={open} onBack={() => setOpen(null)} />

  const add = () => {
    let n = layers.length + 1
    while (layers.some((l) => l.id === `layer-${n}`)) n++
    const source = Object.keys(config.sources ?? {})[0] ?? ''
    update(['layers', layers.length], { id: `layer-${n}`, kind: 'marker', source, legend: true })
    setOpen(layers.length)
  }

  const move = (i, dir) => {
    const next = structuredClone(config)
    const [item] = next.layers.splice(i, 1)
    next.layers.splice(i + dir, 0, item)
    setConfig(next)
  }

  return (
    <Page
      title="Layers"
      intro="Layers further down the list are drawn on top."
      actions={
        <Button onClick={add}>
          <Plus className="size-3.5" /> Add layer
        </Button>
      }
    >
      <List empty="No layers yet">
        {layers.map((layer, i) => (
          <ListRow
            key={`${i}-${layer.id}`}
            title={layer.id}
            muted={narrative && layer.visible === false}
            meta={[KINDS[layer.kind], layer.source ?? layer.styleGroup ?? layer.styleLayers?.join(', '), narrative && layer.visible === false && 'hidden at start']
              .filter(Boolean)
              .join('  ·  ')}
            lead={layer.colorBy ? <Swatch color={Object.values(layer.colorBy.map)[0] ?? layer.colorBy.default} /> : <Swatch color={layer.style?.color} />}
            onClick={() => setOpen(i)}
            actions={
              <>
                {narrative && (
                  <Button variant="ghost" icon onClick={() => update(['layers', i, 'visible'], layer.visible === false ? undefined : false)} title="Visible when the map opens">
                    {layer.visible === false ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                  </Button>
                )}
                <Button variant="ghost" icon disabled={i === 0} onClick={() => move(i, -1)} title="Move up">
                  <ArrowUp className="size-3.5" />
                </Button>
                <Button variant="ghost" icon disabled={i === layers.length - 1} onClick={() => move(i, 1)} title="Move down">
                  <ArrowDown className="size-3.5" />
                </Button>
              </>
            }
          />
        ))}
      </List>
    </Page>
  )
}
