import { Plus, Trash2 } from 'lucide-react'
import { useEditor, fieldsOf } from '../store.js'
import { fill } from '../../src/popup.js'
import { Page, Group, Field, Row, TextInput, Select, Button, Checkbox, ColorPicker } from '../ui.jsx'

function TemplateInput({ value, onChange, fields, placeholder }) {
  return (
    <div className="flex gap-2">
      <TextInput value={value} onChange={onChange} placeholder={placeholder} />
      <div className="w-28 shrink-0">
        <Select value="" onChange={(f) => f && onChange(`${value ?? ''}{${f}}`)} options={fields} placeholder="+ field" />
      </div>
    </div>
  )
}

function ListEditor({ items = [], onChange, keys, labels, placeholders = labels, fields, addLabel, note }) {
  const set = (i, key, v) => onChange(items.map((item, j) => (j === i ? { ...item, [key]: v } : item)))
  return (
    <div className="space-y-2">
      {items.map((item, i) => (
        <div key={i}>
          <div className="grid grid-cols-[8rem_1fr_auto] gap-2">
            <TextInput value={item[keys[0]]} onChange={(v) => set(i, keys[0], v)} placeholder={placeholders[0]} aria-label={labels[0]} />
            <TemplateInput value={item[keys[1]]} onChange={(v) => set(i, keys[1], v)} fields={fields} placeholder={placeholders[1]} />
            <Button variant="danger" onClick={() => onChange(items.filter((_, j) => j !== i))} title="Remove">
              <Trash2 className="size-3.5" />
            </Button>
          </div>
          {note?.(item)}
        </div>
      ))}
      <Button onClick={() => onChange([...items, { [keys[0]]: '', [keys[1]]: '' }])}>
        <Plus className="size-3.5" /> {addLabel}
      </Button>
    </div>
  )
}

export default function PopupSection() {
  const { config, data, update } = useEditor()
  const popup = config.popup
  const markerSources = (config.layers ?? []).filter((l) => l.kind === 'marker').map((l) => l.source)
  const fields = [...new Set(markerSources.flatMap((s) => fieldsOf(data, s)))]
  const set = (key, v) => update(['popup', key], v)
  const markers = markerSources.flatMap((s) => data[s]?.features ?? [])

  const linkNote = (link) => {
    if (!link.href || !markers.length) return null
    const count = markers.filter((f) => /^https?:\/\//.test(fill(link.href, f.properties))).length
    if (count === markers.length) return null
    return (
      <p className={`mt-1 text-xs ${count ? 'text-mid' : 'text-red-700'}`}>
        {count ? `Shows on ${count} of ${markers.length} markers` : 'No marker has a web address here, so this link never shows'}
      </p>
    )
  }

  return (
    <Page title="Popup" intro="What readers see when they click a marker. Use {field} to insert a value from the data.">
      {config.type === 'narrative' ? (
        <Checkbox
          checked={!!popup}
          onChange={(on) => update(['popup'], on ? { ...(popup ?? { title: '' }), mode: 'tooltip' } : undefined)}
          label="Show a tooltip when a marker is clicked"
        />
      ) : (
        <Field label="Show as">
          <Select
            value={popup ? popup.mode : 'off'}
            onChange={(mode) => update(['popup'], mode === 'off' ? undefined : { ...(popup ?? { title: '' }), mode })}
            options={[['off', 'No popup'], ['tooltip', 'Tooltip on the map, for short content'], ['sidebar', 'In the legend panel, for longer content']]}
          />
        </Field>
      )}
      {popup && (
        <>
          <Field label="Title">
            <TemplateInput value={popup.title} onChange={(v) => update(['popup', 'title'], v ?? '')} fields={fields} />
          </Field>
          <Row>
            <Field label="Subtitle">
              <TemplateInput value={popup.subtitle} onChange={(v) => set('subtitle', v)} fields={fields} />
            </Field>
            <Field label="Text">
              <TemplateInput value={popup.body} onChange={(v) => set('body', v)} fields={fields} />
            </Field>
          </Row>
          <Field label="Background colour" hint="Default: white">
            <ColorPicker value={popup.background} onChange={(c) => set('background', c)} />
          </Field>
          <Field label="Text colour" hint="Default: black">
            <ColorPicker value={popup.text} onChange={(c) => set('text', c)} />
          </Field>
          <Group title="Details">
            <ListEditor
              items={popup.fields}
              onChange={(v) => set('fields', v.length ? v : undefined)}
              keys={['label', 'value']}
              labels={['Label', 'Value']}
              fields={fields}
              addLabel="Add detail"
            />
          </Group>
          <Group title="Links">
            <p className="text-xs text-mid">
              Readers see the label. The address usually comes from a column, written as {'{column}'}. Markers without a web address there show no link.
            </p>
            <ListEditor
              items={popup.links}
              onChange={(v) => set('links', v.length ? v : undefined)}
              keys={['label', 'href']}
              labels={['Label', 'URL']}
              placeholders={['Label', '{column} or https://…']}
              note={linkNote}
              fields={fields}
              addLabel="Add link"
            />
          </Group>
        </>
      )}
    </Page>
  )
}
