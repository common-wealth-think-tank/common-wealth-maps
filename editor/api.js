async function request(method, path, body, raw = false) {
  const res = await fetch(`/__editor${path}`, {
    method,
    body: raw ? body : body === undefined ? undefined : JSON.stringify(body),
  })
  const json = await res.json()
  if (!res.ok) throw new Error(json.error ?? res.statusText)
  return json
}

export const api = {
  listMaps: () => request('GET', '/maps'),
  createMap: (slug, type) => request('POST', '/maps', { slug, type }),
  getMap: (slug) => request('GET', `/maps/${slug}`),
  saveMap: (slug, config) => request('PUT', `/maps/${slug}`, config),
  checkMap: (slug, config) => request('POST', `/maps/${slug}/check`, config),
  listFiles: (slug) => request('GET', `/maps/${slug}/files`),
  uploadFile: (slug, path, file) => request('PUT', `/maps/${slug}/files?path=${encodeURIComponent(path)}`, file, true),
}
