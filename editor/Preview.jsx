import { useEffect, useRef, useState } from 'react'
import { renderMap, loadData } from '../src/render.js'
import { useEditor } from './store.js'

const baseUrl = (slug) => new URL(`/${slug}/`, location.origin).href

function structureOf(config) {
  const { steps, view, title, popup, ...rest } = config
  return JSON.stringify({ ...rest, projection: view?.projection, title: rest.showTitle && title })
}

export default function Preview() {
  const container = useRef(null)
  const instance = useRef(null)
  const generation = useRef(0)
  const stepFromPreview = useRef(false)
  const { slug, config, data, step, picking, preview, setData, setPreview, setStep, update } = useEditor()
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)

  const sourcesKey = config ? JSON.stringify(config.sources) : null
  useEffect(() => {
    if (!config) return
    let cancelled = false
    setLoading(true)
    loadData(config, baseUrl(slug))
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setData({}, e.message))
      .finally(() => !cancelled && setLoading(false))
    return () => (cancelled = true)
  }, [slug, sourcesKey])

  const structure = config ? structureOf(config) : null
  const popupKey = config ? JSON.stringify(config.popup) : null
  useEffect(() => {
    if (!config || loading) return
    const timer = setTimeout(async () => {
      const run = ++generation.current
      const previous = instance.current
      const camera = previous && {
        center: previous.map.getCenter(),
        zoom: previous.map.getZoom(),
        pitch: previous.map.getPitch(),
        bearing: previous.map.getBearing(),
      }
      previous?.destroy()
      instance.current = null
      setPreview(null)
      try {
        const current = useEditor.getState()
        const next = await renderMap(container.current, current.config, {
          baseUrl: baseUrl(current.slug),
          data: current.data,
          step: current.step,
          onStepChange: (_, i) => {
            if (i < 0 || useEditor.getState().step === i) return
            stepFromPreview.current = true
            setStep(i)
          },
        })
        if (run !== generation.current) return next.destroy()
        if (camera && current.config.type !== 'narrative') next.map.jumpTo(camera)
        instance.current = next
        setPreview(next)
        setError(null)
      } catch (e) {
        if (run === generation.current) setError(e.message)
      }
    }, 400)
    return () => clearTimeout(timer)
  }, [structure, popupKey, data, loading])

  const contentKey = config?.steps ? JSON.stringify([config.title, config.steps]) : null
  useEffect(() => {
    if (instance.current && config?.steps) instance.current.setContent({ title: config.title, steps: config.steps })
  }, [contentKey])

  useEffect(() => {
    if (stepFromPreview.current) return void (stepFromPreview.current = false)
    if (instance.current && config?.type === 'narrative') instance.current.goToStep(step)
  }, [step])

  useEffect(() => {
    const view = config?.view
    const map = instance.current?.map
    if (!map || config.type === 'narrative' || !view?.center || view.zoom === undefined) return
    const c = map.getCenter()
    if (Math.abs(c.lng - view.center[0]) > 1e-3 || Math.abs(c.lat - view.center[1]) > 1e-3 || Math.abs(map.getZoom() - view.zoom) > 1e-2)
      map.jumpTo({ center: view.center, zoom: view.zoom })
  }, [config?.view?.center?.[0], config?.view?.center?.[1], config?.view?.zoom])

  useEffect(() => {
    const preview = instance.current
    if (!preview || !picking) return
    const { map } = preview
    const target = preview.layers.find(({ layer }) => layer.id === picking.layer)
    if (!target) return
    const canvas = map.getCanvas()
    canvas.style.cursor = 'crosshair'
    const onClick = (e) => {
      const [feature] = map.queryRenderedFeatures(e.point, { layers: target.mapLayerIds.filter((id) => map.getLayer(id)) })
      if (!feature) return
      const ref = preview.data[target.layer.source]?.features[feature.id]?.ref
      if (ref === undefined) return
      const path = ['steps', picking.step, 'highlight', 'ids']
      const ids = useEditor.getState().config.steps[picking.step]?.highlight?.ids ?? []
      const next = ids.includes(ref) ? ids.filter((i) => i !== ref) : [...ids, ref]
      update(path, next.length ? next : undefined)
    }
    map.on('click', onClick)
    return () => {
      map.off('click', onClick)
      canvas.style.cursor = ''
    }
  }, [picking, preview])

  useEffect(
    () => () => {
      generation.current++
      instance.current?.destroy()
    },
    [],
  )

  const dataError = useEditor((s) => s.dataError)
  return (
    <div className="relative h-full w-full">
      <div ref={container} className="absolute inset-0" />
      {(error || dataError) && (
        <div className="absolute left-1/2 top-4 z-50 max-w-md -translate-x-1/2 border-l-2 border-red-700 bg-white px-3 py-2 text-sm text-ink shadow">
          {error || dataError}
        </div>
      )}
      {picking && (
        <div className="absolute bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-sm bg-ink px-3 py-1.5 font-ui text-xs font-medium text-white shadow">
          Click shapes on the map to add or remove them
        </div>
      )}
    </div>
  )
}
