export default defineNuxtConfig({
  compatibilityDate: '2025-03-01',
  devtools: { enabled: false },
  css: ['~/assets/css/tokens.css', '~/assets/css/main.css'],
  app: {
    head: {
      title: 'Landsome | Land opportunities in Baybay City',
      meta: [{ name: 'description', content: 'Landsome brings local land opportunities in Baybay City into one searchable place.' }],
      htmlAttrs: { lang: 'en' },
    },
  },
  runtimeConfig: {
    codeNameApiBase: process.env.CODE_NAME_API_BASE || '',
    codeNameWebProxyKey: process.env.CODE_NAME_WEB_PROXY_KEY || '',
    codeNameApiProxyKey: process.env.CODE_NAME_API_PROXY_KEY || '',
    vercelEnv: process.env.VERCEL_ENV || '',
  },
  routeRules: {
    '/': { prerender: true },
    '/privacy': { prerender: true },
    '/terms': { prerender: true },
    '/cookies': { prerender: true },
    '/data-deletion': { prerender: true },
  },
  nitro: { preset: 'vercel' },
  typescript: { strict: true, typeCheck: true },
})
