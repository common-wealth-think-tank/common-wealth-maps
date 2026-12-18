const WIDTH = 120

function inline(value) {
  if (Array.isArray(value)) return `[${value.map(inline).join(', ')}]`
  if (value && typeof value === 'object') {
    const entries = Object.entries(value).map(([k, v]) => `${JSON.stringify(k)}: ${inline(v)}`)
    return entries.length ? `{ ${entries.join(', ')} }` : '{}'
  }
  return JSON.stringify(value)
}

function hasLongText(value) {
  if (typeof value === 'string') return value.length > 60
  return !!value && typeof value === 'object' && Object.values(value).some(hasLongText)
}

export function formatJson(value, indent = '', prefix = '') {
  const one = inline(value)
  if (typeof value !== 'object' || value === null) return one
  if (indent.length + prefix.length + one.length <= WIDTH && !hasLongText(value)) return one

  const inner = indent + '  '
  if (Array.isArray(value)) return `[\n${value.map((v) => inner + formatJson(v, inner)).join(',\n')}\n${indent}]`
  const entries = Object.entries(value).map(([k, v]) => {
    const key = `${JSON.stringify(k)}: `
    return inner + key + formatJson(v, inner, key)
  })
  if (indent) return `{\n${entries.join(',\n')}\n${indent}}`
  const spaced = entries.map((e, i) => (i > 0 && (e.includes('\n') || entries[i - 1].includes('\n')) ? `\n${e}` : e))
  return `{\n${spaced.join(',\n')}\n}`
}
