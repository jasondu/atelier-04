const jobs = 'https://api.kie.ai/api/v1/jobs/'
const limit = 6 * 1024 * 1024
const json = (data, status = 200) => Response.json(data, { status })
const invalid = () => json({ error: 'Invalid request' }, 400)

async function route(request, env) {
  const url = new URL(request.url)
  const path = url.pathname
  const get = request.method === 'GET'
  if (get && /^\/image\/[a-f0-9-]{36}$/.test(path)) {
    const { value, metadata } = await env.IMAGES.getWithMetadata(path, 'arrayBuffer')
    return value ? new Response(value, { headers: { 'Content-Type': metadata.type } }) : new Response(null, { status: 404 })
  }

  const upload = path === '/api/upload'
  const status = path === '/api/atelier/status'
  if (!(get && status || request.method === 'POST' && (upload || path === '/api/atelier/create'))) return invalid()
  const key = request.headers.get('X-Kie-Api-Key')?.trim() || env.KIE_API_KEY
  if (!key) return json({ error: 'Missing key' }, 401)
  let body
  if (!get) {
    if (+request.headers.get('Content-Length') > limit) return invalid()
    try {
      const raw = await request.text()
      if (raw.length > limit) return invalid()
      body = JSON.parse(raw)
    } catch { return invalid() }
  }
  if (upload) {
    const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+=*)$/.exec(body?.dataUrl)
    if (!match) return invalid()
    let bytes
    try { bytes = Uint8Array.from(atob(match[2]), c => c.charCodeAt(0)) } catch { return invalid() }
    const id = '/image/' + crypto.randomUUID()
    await env.IMAGES.put(id, bytes, { expirationTtl: 3600, metadata: { type: 'image/' + match[1] } })
    return json({ url: url.origin + id })
  }
  const init = { headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    redirect: 'error', signal: AbortSignal.timeout(25000) }
  let endpoint
  if (status) {
    const id = url.searchParams.get('taskId')
    if (!/^[\w-]{1,160}$/.test(id || '')) return invalid()
    endpoint = 'recordInfo?taskId=' + encodeURIComponent(id)
  } else {
    if (typeof body?.prompt !== 'string' || !body.prompt.trim() || body.prompt.length > 2000) return invalid()
    if (typeof body.imageUrl !== 'string' || !body.imageUrl.startsWith('https://' + url.host + '/image/') ||
        !/^[a-f0-9-]{36}$/.test(body.imageUrl.slice(url.origin.length + 7))) return invalid()
    endpoint = 'createTask'
    init.method = 'POST'
    init.body = JSON.stringify({ model: 'nano-banana-3', input: {
      prompt: body.prompt, image_input: [body.imageUrl], aspect_ratio: '1:1'
    } })
  }
  const response = await fetch(jobs + endpoint, init)
  const result = await response.json()
  if (!response.ok || Number(result.code) !== 200) return json({ error: 'Kie request failed' }, 502)
  if (!status) return json({ taskId: result.data.taskId })
  const { state, resultJson } = result.data
  if (state !== 'success') return json({ state })
  const link = JSON.parse(resultJson).resultUrls[0]
  if (!/^https:\/\//.test(link)) return invalid()
  // Only fetch a result supplied by Kie. Keep canvas pixels readable across origins.
  const file = await fetch(link, { redirect: 'error', signal: AbortSignal.timeout(20000) })
  const type = file.headers.get('content-type') || ''
  if (!file.ok || !/^image\/(png|jpeg|webp)\b/.test(type)) return json({ error: 'Invalid output' }, 502)
  return new Response(file.body, { headers: { 'Content-Type': type } })
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin')
    if (origin && origin !== env.SITE_ORIGIN) return new Response(null, { status: 403 })
    let response
    try {
      response = request.method === 'OPTIONS' ? new Response(null, { status: 204 }) : await route(request, env)
    } catch { response = json({ error: 'Service unavailable' }, 502) }
    const headers = response.headers
    headers.set('Access-Control-Allow-Origin', env.SITE_ORIGIN)
    headers.set('Access-Control-Allow-Headers', 'Content-Type, X-Kie-Api-Key')
    headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    headers.set('X-Content-Type-Options', 'nosniff')
    headers.set('Cache-Control', 'no-store')
    return response
  }
}
