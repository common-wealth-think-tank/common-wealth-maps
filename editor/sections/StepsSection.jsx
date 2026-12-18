import { useState } from 'react'
import { ArrowUp, ArrowDown, ChevronLeft, ChevronRight, Copy, Crop, Plus, Trash2, Eye, EyeOff, MousePointerClick } from 'lucide-react'
import { useEditor, fieldsOf, valuesOf } from '../store.js'
import {
  Page,
  DetailHeader,
  Group,
  List,
  ListRow,
  Field,
  Row,
  TextInput,
  TextArea,
  NumberInput,
  Select,
  MultiSelect,
  Button,
  UploadButton,
  CommitInput,
} from '../ui.jsx'
import { captureCamera } from './MapSection.jsx'

function visibilityAt(config, index) {
  const visible = Object.fromEntries(config.layers.map((l) => [l.id, l.visible !== false]))
  for (const step of config.steps.slice(0, index + 1)) {
    for (const id of step.layers?.show ?? []) visible[id] = true
    for (const id of step.layers?.hide ?? []) visible[id] = false
  }
  return visible
}

function LayerToggles({ index }) {
  const { config, update } = useEditor()
  const step = config.steps[index]
  const visible = visibilityAt(config, index)
  const before = index > 0 ? visibilityAt(config, index - 1) : Object.fromEntries(config.layers.map((l) => [l.id, l.visible !== false]))

  const setAction = (id, action) => {
    const show = (step.layers?.show ?? []).filter((l) => l !== id)
    const hide = (step.layers?.hide ?? []).filter((l) => l !== id)
    if (action === 'show') show.push(id)
    if (action === 'hide') hide.push(id)
    const layers = { ...(show.length && { show }), ...(hide.length && { hide }) }
    update(['steps', index, 'layers'], Object.keys(layers).length ? layers : undefined)
  }

  if (!config.layers.length) return <p className="text-xs text-mid">No layers yet.</p>
  return (
    <div className="border-t border-line">
      {config.layers.map((l) => {
        const action = step.layers?.show?.includes(l.id) ? 'show' : step.layers?.hide?.includes(l.id) ? 'hide' : ''
        return (
          <div key={l.id} className="grid grid-cols-[1.25rem_1fr_10rem] items-center gap-2 border-b border-line py-1.5">
            {visible[l.id] ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5 text-mid" />}
            <span className={`truncate text-sm ${visible[l.id] ? '' : 'text-mid'}`}>{l.id}</span>
            <Select
              value={action}
              onChange={(v) => setAction(l.id, v)}
              placeholder={before[l.id] ? 'No change (on)' : 'No change (off)'}
              options={[['show', 'Turn on'], ['hide', 'Turn off']]}
            />
          </div>
        )
      })}
    </div>
  )
}

function Highlight({ index }) {
  const { config, data, update, picking, setPicking } = useEditor()
  const hl = config.steps[index].highlight
  const path = ['steps', index, 'highlight']
  const layers = config.layers.filter((l) => l.kind !== 'style' && !config.sources?.[l.source]?.tileset)
  const layer = layers.find((l) => l.id === hl?.layer)
  const mode = hl?.ids ? 'ids' : 'field'
  const isPicking = picking?.step === index

  return (
    <>
      <p className="text-xs text-mid">Everything else in the layer is faded.</p>
      <Row>
        <Field label="Layer">
          <Select
            value={hl?.layer}
            onChange={(id) => {
              setPicking(null)
              update(path, id ? { layer: id, field: '', values: [] } : undefined)
            }}
            options={layers.map((l) => l.id)}
            placeholder="Nothing highlighted"
          />
        </Field>
        {hl && (
          <Field label="Choose by">
            <Select
              value={mode}
              onChange={(m) => {
                setPicking(null)
                update(path, m === 'ids' ? { layer: hl.layer, ids: [] } : { layer: hl.layer, field: '', values: [] })
              }}
              options={[['field', 'Value in the data'], ['ids', 'Picking shapes on the map']]}
            />
          </Field>
        )}
      </Row>
      {hl && mode === 'field' && layer && (
        <>
          <Field label="Field">
            <Select value={hl.field} onChange={(f) => update(path, { layer: hl.layer, field: f ?? '', values: [] })} options={fieldsOf(data, layer.source)} placeholder="Choose" />
          </Field>
          {hl.field && (
            <Field label="Values">
              <MultiSelect value={hl.values} onChange={(v) => update([...path, 'values'], v)} options={valuesOf(data, layer.source, hl.field)} />
            </Field>
          )}
        </>
      )}
      {hl && mode === 'ids' && (
        <div className="flex items-center gap-3">
          <Button variant={isPicking ? 'primary' : 'default'} onClick={() => setPicking(isPicking ? null : { step: index, layer: hl.layer })}>
            <MousePointerClick className="size-3.5" /> {isPicking ? 'Done picking' : 'Pick on the map'}
          </Button>
          <span className="font-mono text-xs text-mid">{hl.ids?.length ? `ids ${hl.ids.join(', ')}` : 'none picked'}</span>
        </div>
      )}
    </>
  )
}

function StepDetail({ onBack }) {
  const { config, files, preview, update, upload, step: index, setStep } = useEditor()
  const step = config.steps[index]
  const count = config.steps.length
  const path = (...p) => ['steps', index, ...p]
  const camera = step.camera ?? {}
  const images = files.filter((f) => /\.(jpe?g|png|svg|webp|gif)$/i.test(f))

  return (
    <>
      <DetailHeader
        back="All steps"
        onBack={onBack}
        title={step.title || 'Untitled step'}
        meta={`Step ${index + 1} of ${count}`}
        actions={
          <>
            <Button variant="ghost" icon disabled={index === 0} onClick={() => setStep(index - 1)} title="Previous step">
              <ChevronLeft className="size-4" />
            </Button>
            <Button variant="ghost" icon disabled={index === count - 1} onClick={() => setStep(index + 1)} title="Next step">
              <ChevronRight className="size-4" />
            </Button>
          </>
        }
      />

      <div className="space-y-5">
        <Row>
          <Field label="Title">
            <TextInput value={step.title} onChange={(v) => update(path('title'), v)} />
          </Field>
          <Field label="Date (optional)">
            <TextInput value={step.date} onChange={(v) => update(path('date'), v)} />
          </Field>
        </Row>

        <Field label="Text (Markdown)">
          <TextArea rows={7} value={step.body} onChange={(v) => update(path('body'), v)} />
        </Field>

        <Field label="Image above the text">
          <div className="flex gap-2">
            <Select
              mono
              value={step.image?.src}
              onChange={(src) => update(path('image'), src ? { alt: '', ...step.image, src } : undefined)}
              options={images}
              placeholder="No image"
            />
            <UploadButton accept="image/*" onFile={async (f) => update(path('image'), { alt: '', ...step.image, src: await upload(f, 'images') })} />
          </div>
          {step.image && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <TextInput value={step.image.alt} onChange={(v) => update(path('image', 'alt'), v ?? '')} placeholder="Description for screen readers" />
              <TextInput value={step.image.credit} onChange={(v) => update(path('image', 'credit'), v)} placeholder="Credit (optional)" />
            </div>
          )}
        </Field>

        <Group title="Camera">
          <p className="text-xs text-mid">Move the preview map to where this step should be, then use it.</p>
          <Button
            variant="primary"
            disabled={!preview}
            onClick={() => update(path('camera'), { ...captureCamera(preview.map), ...(camera.duration && { duration: camera.duration }) })}
          >
            <Crop className="size-3.5" /> Use the preview's current view
          </Button>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Longitude">
              <NumberInput value={camera.center?.[0]} onChange={(v) => update(path('camera', 'center'), [v ?? 0, camera.center?.[1] ?? 0])} />
            </Field>
            <Field label="Latitude">
              <NumberInput value={camera.center?.[1]} onChange={(v) => update(path('camera', 'center'), [camera.center?.[0] ?? 0, v ?? 0])} />
            </Field>
            <Field label="Zoom">
              <NumberInput value={camera.zoom} onChange={(v) => update(path('camera', 'zoom'), v)} />
            </Field>
            <Field label="Move time (ms)">
              <NumberInput value={camera.duration} onChange={(v) => update(path('camera', 'duration'), v)} placeholder="2000" step={100} />
            </Field>
          </div>
        </Group>

        <Group title="Layers">
          <p className="text-xs text-mid">Changes carry on into later steps.</p>
          <LayerToggles index={index} />
        </Group>

        <Group title="Highlight">
          <Highlight index={index} />
        </Group>

        <Group title="Link">
          <Field label="Step ID" hint="Used in the link to this step, e.g. /map-name/#this-id">
            <CommitInput
              mono
              value={step.id}
              onCommit={(raw) => {
                const id = raw.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')
                if (id && !config.steps.some((s) => s.id === id)) update(path('id'), id)
              }}
            />
          </Field>
        </Group>
      </div>
    </>
  )
}

export default function StepsSection() {
  const { config, preview, setConfig, step, setStep } = useEditor()
  const [open, setOpen] = useState(false)
  const steps = config.steps ?? []

  if (open && steps[step]) return <StepDetail onBack={() => setOpen(false)} />

  const move = (i, dir) => {
    const next = structuredClone(config)
    const [item] = next.steps.splice(i, 1)
    next.steps.splice(i + dir, 0, item)
    setConfig(next)
    if (step === i) setStep(i + dir)
    else if (step === i + dir) setStep(i)
  }

  const duplicate = (i) => {
    const next = structuredClone(config)
    const copy = structuredClone(steps[i])
    let n = 2
    while (next.steps.some((s) => s.id === `${steps[i].id}-${n}`)) n++
    copy.id = `${steps[i].id}-${n}`
    next.steps.splice(i + 1, 0, copy)
    setConfig(next)
    setStep(i + 1)
  }

  const remove = (i) => {
    if (!confirm(`Remove "${steps[i].title || 'Untitled step'}"?`)) return
    const next = structuredClone(config)
    next.steps.splice(i, 1)
    setConfig(next)
    setStep(Math.max(0, Math.min(step > i ? step - 1 : step, next.steps.length - 1)))
  }

  const add = () => {
    const next = structuredClone(config)
    let n = steps.length + 1
    while (steps.some((s) => s.id === `step-${n}`)) n++
    const camera = preview ? captureCamera(preview.map) : (steps[step]?.camera ?? { center: [0, 30], zoom: 1.5 })
    next.steps.splice(step + 1, 0, { id: `step-${n}`, title: '', camera })
    setConfig(next)
    setStep(step + 1)
    setOpen(true)
  }

  return (
    <Page
      title="Steps"
      intro="Readers move through these in order. Choose one to edit it and see it in the preview."
      actions={
        <Button onClick={add}>
          <Plus className="size-3.5" /> Add step
        </Button>
      }
    >
      <List empty="No steps yet">
        {steps.map((s, i) => (
          <ListRow
            key={i}
            title={s.title || 'Untitled step'}
            meta={[s.date, s.image && 'image', s.highlight && 'highlight', (s.layers?.show || s.layers?.hide) && 'layers'].filter(Boolean).join('  ·  ') || ' '}
            lead={
              <span className={`font-mono text-xs ${i === step ? 'font-medium text-accent' : 'text-mid'}`}>{i + 1}</span>
            }
            onClick={() => {
              setStep(i)
              setOpen(true)
            }}
            actions={
              <>
                <Button variant="ghost" icon disabled={i === 0} onClick={() => move(i, -1)} title="Move earlier">
                  <ArrowUp className="size-3.5" />
                </Button>
                <Button variant="ghost" icon disabled={i === steps.length - 1} onClick={() => move(i, 1)} title="Move later">
                  <ArrowDown className="size-3.5" />
                </Button>
                <Button variant="ghost" icon onClick={() => duplicate(i)} title="Duplicate">
                  <Copy className="size-3.5" />
                </Button>
                <Button variant="danger" icon disabled={steps.length === 1} onClick={() => remove(i)} title="Remove">
                  <Trash2 className="size-3.5" />
                </Button>
              </>
            }
          />
        ))}
      </List>
    </Page>
  )
}
