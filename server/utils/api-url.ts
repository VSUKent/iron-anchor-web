export function buildApiUrl(base: string, routePath: string): URL {
  const apiBase = new URL(base)
  const basePath = apiBase.pathname.replace(/\/+$/, '')
  apiBase.pathname = `${basePath.endsWith('/api') ? basePath : `${basePath}/api`}/`
  return new URL(routePath.split('/').map(encodeURIComponent).join('/'), apiBase)
}
