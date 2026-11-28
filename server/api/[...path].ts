import { defineEventHandler, getMethod, getRequestHeaders, getRequestIP, getRequestURL, readRawBody, sendRedirect, setResponseHeader } from 'h3'
import { ofetch } from 'ofetch'
import { matchesApiProxyKey } from '../utils/proxy-key'

const proxyHeader = 'x-code-name-web-proxy-key'
const apiKeyHeader = 'x-code-name-api-proxy-key'
const hopByHopHeaders = new Set([
  'connection', 'proxy-connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'te',
  'trailer', 'transfer-encoding', 'upgrade', 'host', 'content-length',
])
const allowedRoutes: Array<{ method: string; pattern: RegExp }> = [
  { method: 'GET', pattern: /^health$/ },
  { method: 'GET', pattern: /^profile$/ }, { method: 'PUT', pattern: /^profile$/ },
  { method: 'GET', pattern: /^listings\/compare$/ },
  { method: 'GET', pattern: /^listings\/[A-Za-z0-9_-]+\/documents$/ },
  { method: 'DELETE', pattern: /^listings\/[A-Za-z0-9_-]+\/documents\/[A-Za-z0-9_-]+$/ },
  { method: 'GET', pattern: /^listings$/ }, { method: 'POST', pattern: /^listings$/ },
  { method: 'GET', pattern: /^listings\/[A-Za-z0-9_-]+$/ }, { method: 'PATCH', pattern: /^listings\/[A-Za-z0-9_-]+$/ }, { method: 'DELETE', pattern: /^listings\/[A-Za-z0-9_-]+$/ },
  { method: 'POST', pattern: /^listings\/[A-Za-z0-9_-]+\/documents$/ },
  { method: 'GET', pattern: /^(barangays|land-types)$/ }, { method: 'GET', pattern: /^favorites$/ }, { method: 'POST', pattern: /^favorites$/ },
  { method: 'DELETE', pattern: /^favorites\/[A-Za-z0-9_-]+$/ }, { method: 'POST', pattern: /^reports$/ }, { method: 'GET', pattern: /^reports$/ },
  { method: 'POST', pattern: /^inquiries$/ }, { method: 'GET', pattern: /^inquiries$/ },
  { method: 'POST', pattern: /^inquiries\/[A-Za-z0-9_-]+\/messages$/ }, { method: 'GET', pattern: /^inquiries\/[A-Za-z0-9_-]+\/messages$/ },
  { method: 'PATCH', pattern: /^inquiries\/[A-Za-z0-9_-]+$/ },
  { method: 'GET', pattern: /^moderation\/listings$/ }, { method: 'PATCH', pattern: /^moderation\/listings\/[A-Za-z0-9_-]+$/ },
  { method: 'PATCH', pattern: /^moderation\/listings\/[A-Za-z0-9_-]+\/verification$/ }, { method: 'PATCH', pattern: /^moderation\/reports\/[A-Za-z0-9_-]+$/ },
  { method: 'POST', pattern: /^admin\/(barangays|land-types)$/ }, { method: 'PATCH', pattern: /^admin\/(barangays|land-types)\/[A-Za-z0-9_-]+$/ },
  { method: 'GET', pattern: /^admin\/settings$/ }, { method: 'PUT', pattern: /^admin\/settings\/[A-Za-z0-9_-]+$/ },
  { method: 'GET', pattern: /^admin\/metrics$/ },
  { method: 'GET', pattern: /^admin\/users\/[A-Za-z0-9_-]+\/roles$/ },
  { method: 'PUT', pattern: /^admin\/users\/[A-Za-z0-9_-]+\/roles\/(system_administrator|administrator|moderator)$/ },
  { method: 'DELETE', pattern: /^admin\/users\/[A-Za-z0-9_-]+\/roles\/(system_administrator|administrator|moderator)$/ },
  { method: 'GET', pattern: /^alerts$/ }, { method: 'POST', pattern: /^alerts$/ }, { method: 'DELETE', pattern: /^alerts\/[A-Za-z0-9_-]+$/ },
  { method: 'GET', pattern: /^alerts\/new-listings$/ },
  { method: 'GET', pattern: /^sync\/full$/ },
  ...['profiles','user_roles','barangays','land_types','listings','listing_private_details','listing_locations','listing_photos','listing_documents','listing_verifications','favorites','barangay_alerts','inquiries','inquiry_messages','listing_reports','moderation_actions','system_settings'].flatMap(table => [
    { method: 'GET', pattern: new RegExp(`^sync/${table}$`) },
    { method: 'POST', pattern: new RegExp(`^sync/${table}$`) },
    { method: 'GET', pattern: new RegExp(`^sync/${table}/count$`) },
  ]),
]
function unavailable() { return { data: null, feedback: { opCode: 'IA-502', message: 'Back-end unavailable.' } } }

export default defineEventHandler(async (event) => {
  const routePath = (event.context.params?.path || '').replace(/^\/+|\/+$/g, '')
  const method = getMethod(event).toUpperCase()
  if (!allowedRoutes.some(route => route.method === method && route.pattern.test(routePath))) return sendRedirect(event, '/', 302)

  const config = useRuntimeConfig(event)
  const base = String(config.codeNameApiBase || '').trim()
  const webKey = String(config.codeNameWebProxyKey || '')
  const apiKey = String(config.codeNameApiProxyKey || '')
  if (!base || (config.vercelEnv && (!webKey || !apiKey))) {
    event.node.res.statusCode = 502
    setResponseHeader(event, 'content-type', 'application/json; charset=utf-8')
    return unavailable()
  }

  const incoming = getRequestHeaders(event)
  const headers: Record<string, string> = {}
  for (const name of ['accept', 'authorization', 'content-type', 'idempotency-key']) {
    const value = incoming[name]
    if (value) headers[name] = value
  }
  // Do not forward browser Origin or any caller supplied proxy credential.
  for (const name of Object.keys(headers)) {
    if (name === 'origin' || name === proxyHeader || hopByHopHeaders.has(name.toLowerCase())) delete headers[name]
  }
  const ip = getRequestIP(event)
  headers['x-forwarded-for'] = ip || event.node.req.socket.remoteAddress || 'unknown'
  headers[proxyHeader] = webKey

  try {
    const apiBase = new URL(base)
    apiBase.pathname = apiBase.pathname.replace(/\/+$/, '')
    if (!apiBase.pathname.endsWith('/api')) apiBase.pathname += '/api'
    apiBase.pathname += '/'
    const targetUrl = new URL(routePath.split('/').map(encodeURIComponent).join('/'), apiBase)
    targetUrl.search = getRequestURL(event).search
    const body = ['GET', 'HEAD'].includes(method) ? undefined : await readRawBody(event, false)
    const response = await ofetch.raw(targetUrl.toString(), { method, headers, body, ignoreResponseError: true, responseType: 'text', redirect: 'manual' })
    if (!matchesApiProxyKey(response.headers.get(apiKeyHeader), apiKey)) {
      event.node.res.statusCode = 502
      setResponseHeader(event, 'content-type', 'application/json; charset=utf-8')
      return unavailable()
    }
    const responseHopByHop = new Set(hopByHopHeaders)
    for (const name of (response.headers.get('connection') || '').split(',')) {
      if (name.trim()) responseHopByHop.add(name.trim().toLowerCase())
    }
    for (const [name, value] of response.headers.entries()) {
      const lower = name.toLowerCase()
      if (lower === apiKeyHeader || lower === 'set-cookie' || responseHopByHop.has(lower)) continue
      setResponseHeader(event, name, value)
    }
    event.node.res.statusCode = response.status
    return response._data
  } catch {
    event.node.res.statusCode = 502
    setResponseHeader(event, 'content-type', 'application/json; charset=utf-8')
    return unavailable()
  }
})
