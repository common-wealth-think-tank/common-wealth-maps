import { Crop } from 'lucide-react'
import { useEditor } from '../store.js'
import { themes, defaultTheme } from '../../src/theme.js'
import { Page, Group, Field, Row, TextInput, TextArea, NumberInput, Select, Button, ColorPicker, Checkbox, round } from '../ui.jsx'

export function captureCamera(map, extras = false) {
  const c = map.getCenter()
  const camera = { center: [round(c.lng, 4), round(c.lat, 4)], zoom: round(map.getZoom(), 2) }
  if (extras) {
    const pitch = round(map.getPitch(), 1)
    const bearing = round(map.getBearing(), 1)
    if (pitch) camera.pitch = pitch
    if (bearing) camera.bearing = bearing
  }
  return camera
}

export default function MapSection() {
  const { config, update, preview } = useEditor()
  const view = config.view ?? {}

  const setPanelColor = (key, c) => {
    const next = { ...config.panelColors, [key]: c }
    if (!c) delete next[key]
    update(['panelColors'], Object.keys(next).length ? next : undefined)
  }

  const changeType = (type) => {
    update(['type'], type)
    if (type === 'narrative' && !config.steps?.length) {
      const camera = preview ? captureCamera(preview.map) : { center: [0, 30], zoom: 1.5 }
      useEditor.getState().update(['steps'], [{ id: 'intro', title: 'Introduction', camera }])
    }
  }

  return (
    <Page title="Map" intro="The basics: what kind of map this is and where it starts.">
      <Field label="Title">
        <TextInput value={config.title} onChange={(v) => update(['title'], v)} />
      </Field>
      <Field label="Theme" hint="Colours and fonts">
        <Select
          value={config.theme ?? defaultTheme}
          onChange={(v) => update(['theme'], v === defaultTheme ? undefined : v)}
          options={Object.entries(themes).map(([id, t]) => [id, t.name])}
        />
      </Field>
      <Row>
        <Field label="Type">
          <Select value={config.type} onChange={changeType} options={[['marker', 'Marker map'], ['narrative', 'Narrative map']]} />
        </Field>
        <Field label="Projection">
          <Select
            value={view.projection}
            onChange={(v) => update(['view', 'projection'], v)}
            placeholder="From the style"
            options={[['mercator', 'Flat (mercator)'], ['globe', 'Globe']]}
          />
        </Field>
      </Row>
      {config.type === 'narrative' && (
        <Field label="Story layout">
          <Select
            value={config.panel ?? 'overlay'}
            onChange={(v) => update(['panel'], v)}
            options={[['overlay', 'Cards scrolling over the map'], ['full', 'A column beside the map']]}
          />
        </Field>
      )}
      {config.type === 'narrative' && (
        <>
          <Field label="Panel background colour" hint={config.panel === 'full' ? 'Default: set by the theme' : 'Default: white'}>
            <ColorPicker value={config.panelColors?.background} onChange={(c) => setPanelColor('background', c)} />
          </Field>
          <Field label="Panel text colour" hint="Default: black">
            <ColorPicker value={config.panelColors?.text} onChange={(c) => setPanelColor('text', c)} />
          </Field>
        </>
      )}
      <Field label="Basemap style" hint="A Mapbox Studio style URL">
        <TextInput mono value={config.basemap} onChange={(v) => update(['basemap'], v)} placeholder="mapbox://styles/…" />
      </Field>

      {config.type !== 'narrative' && (
        <Group title="Legend panel">
          <Field label="Position" hint="Marker details open in this panel too, when the popup is set to show there">
            <Select
              value={config.legendPosition ?? 'left'}
              onChange={(v) => update(['legendPosition'], v === 'left' ? undefined : v)}
              options={[['left', 'Top left'], ['right', 'Top right']]}
            />
          </Field>
          <Checkbox checked={config.showTitle} onChange={(v) => update(['showTitle'], v || undefined)} label="Show the title" />
          <Field label="Description" hint="Shown at the top of the legend. Markdown works, e.g. [link](https://…)">
            <TextArea rows={3} value={config.description} onChange={(v) => update(['description'], v || undefined)} />
          </Field>
        </Group>
      )}
      <Group title={config.type === 'narrative' ? 'Starting view, shown with the title' : 'Starting view'}>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Longitude">
            <NumberInput value={view.center?.[0]} onChange={(v) => update(['view', 'center'], [v ?? 0, view.center?.[1] ?? 0])} />
          </Field>
          <Field label="Latitude">
            <NumberInput value={view.center?.[1]} onChange={(v) => update(['view', 'center'], [view.center?.[0] ?? 0, v ?? 0])} />
          </Field>
          <Field label="Zoom">
            <NumberInput value={view.zoom} onChange={(v) => update(['view', 'zoom'], v)} />
          </Field>
        </div>
        <Button
          variant="primary"
          disabled={!preview}
          onClick={() => {
            const { center, zoom } = captureCamera(preview.map)
            useEditor.getState().update(['view'], { ...view, center, zoom })
          }}
        >
          <Crop className="size-3.5" /> Use the preview's current view
        </Button>
      </Group>
    </Page>
  )
}
