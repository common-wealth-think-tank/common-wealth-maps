import { create } from 'zustand'
import { api } from './api.js'

export function setIn(obj, path, value) {
  const next = structuredClone(obj)
  let target = next
  for (const key of path.slice(0, -1)) {
    target[key] ??= typeof key === 'number' ? [] : {}
    target = target[key]
  }
  const last = path.at(-1)
  if (value === undefined || value === '') {
    if (Array.isArray(target)) target.splice(last, 1)
    else delete target[last]
  } else {
    target[last] = value
  }
  return next
}

export const useEditor = create((set, get) => ({
  slug: null,
  config: null,
  savedJson: null,
  files: [],
  errors: [],
  warnings: [],
  saving: false,
  saveError: null,
  data: {},
  dataError: null,
  preview: null,
  step: 0,
  picking: null,

  async open(slug) {
    const config = await api.getMap(slug)
    const files = await api.listFiles(slug)
    set({
      slug,
      config,
      savedJson: JSON.stringify(config),
      files,
      errors: [],
      warnings: [],
      saveError: null,
      data: {},
      dataError: null,
      step: 0,
      picking: null,
    })
    history.replaceState(null, '', `#${slug}`)
  },

  setConfig: (config) => set({ config }),
  update: (path, value) => set({ config: setIn(get().config, path, value) }),

  async refreshFiles() {
    set({ files: await api.listFiles(get().slug) })
  },

  async upload(file, folder = '') {
    const path = folder ? `${folder}/${file.name}` : file.name
    await api.uploadFile(get().slug, path, file)
    await get().refreshFiles()
    return path
  },

  async save() {
    const { slug, config } = get()
    set({ saving: true, saveError: null })
    try {
      const { warnings } = await api.saveMap(slug, config)
      set({ savedJson: JSON.stringify(config), warnings, errors: [] })
    } catch (e) {
      set({ saveError: e.message })
    } finally {
      set({ saving: false })
    }
  },

  setCheck: ({ errors, warnings }) => set({ errors, warnings }),
  setData: (data, dataError = null) => set({ data, dataError }),
  setPreview: (preview) => set({ preview }),
  setStep: (step) => set({ step }),
  setPicking: (picking) => set({ picking }),
}))

export const isDirty = (s) => s.config && JSON.stringify(s.config) !== s.savedJson

export function fieldsOf(data, sourceId) {
  const features = data[sourceId]?.features ?? []
  const keys = new Set()
  for (const f of features) for (const k of Object.keys(f.properties ?? {})) if (!k.startsWith('_')) keys.add(k)
  return [...keys]
}

export function valuesOf(data, sourceId, field) {
  const features = data[sourceId]?.features ?? []
  return [...new Set(features.flatMap((f) => [f.properties?.[field]].flat()).filter((v) => v !== '' && v != null))]
    .map(String)
    .sort()
}
