import Papa from 'papaparse'

export function parseCsv(text) {
  const { data, meta } = Papa.parse(text, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  })
  return { rows: data, headers: meta.fields }
}

export function isEmptyRow(row) {
  return Object.values(row).every((v) => !v || !v.trim())
}

export function toNumber(value) {
  const s = (value ?? '').trim()
  return s === '' || isNaN(s) ? null : Number(s)
}

export function splitValues(value) {
  return [...new Set((value ?? '').split(',').map((v) => v.trim()).filter(Boolean))]
}

export function csvToFeatures(text, source) {
  const { rows } = parseCsv(text)
  const multi = new Set(source.multiValue ?? [])
  const rename = source.rename ?? {}
  const features = []

  rows.forEach((row) => {
    if (isEmptyRow(row)) return
    const lat = toNumber(row[source.columns.lat])
    const lng = toNumber(row[source.columns.lng])
    if (lat === null || lng === null) return

    const properties = {}
    for (const [key, raw] of Object.entries(row)) {
      const value = multi.has(key) ? splitValues(raw) : (raw ?? '').trim()
      properties[key] = value
      if (rename[key]) properties[rename[key]] = value
    }
    features.push({
      type: 'Feature',
      properties,
      geometry: { type: 'Point', coordinates: [lng, lat] },
    })
  })

  return { type: 'FeatureCollection', features }
}
