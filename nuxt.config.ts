export default defineNuxtConfig({
  compatibilityDate: '2025-03-01',
  devtools: { enabled: false },
  css: ['~/assets/css/tokens.css', '~/assets/css/main.css'],
  app: {
    head: {
      title: 'Landsome | Land opportunities in Baybay City',
      meta: [
        { name: 'description', content: 'Landsome brings local land opportunities in Baybay City into one searchable place.' },
        { property: 'og:title', content: 'Landsome | Land opportunities in Baybay City' },
        { property: 'og:description', content: 'Find your ground in Baybay. Discover trusted land for sale and rent across Baybay City.' },
        { property: 'og:image', content: '/og-image-1200x630.png' },
        { name: 'theme-color', content: '#faf9f6' },
      ],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400..700;1,9..40,400..600&family=Instrument+Serif:ital@0;1&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap',
        },
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon-180.png' },
      ],
      htmlAttrs: { lang: 'en' },
    },
  },
  runtimeConfig: {
    codeNameApiBase: process.env.CODE_NAME_API_BASE || '',
    codeNameWebProxyKey: process.env.CODE_NAME_WEB_PROXY_KEY || '',
    codeNameApiProxyKey: process.env.CODE_NAME_API_PROXY_KEY || '',
    vercelEnv: process.env.VERCEL_ENV || '',
    public: {
      supabaseUrl: process.env.NUXT_PUBLIC_SUPABASE_URL || 'https://shratujcskhkkxjtskrh.supabase.co',
    },
  },
  routeRules: {
    '/': { prerender: true },
    '/privacy': { prerender: true },
    '/terms': { prerender: true },
    '/cookies': { prerender: true },
    '/data-deletion': { prerender: true },
    '/listings': { ssr: false },
    '/listings/**': { ssr: false },
    '/compare': { ssr: false },
  },
  nitro: { preset: 'vercel' },
  typescript: { strict: true, typeCheck: true },
})
