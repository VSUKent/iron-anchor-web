<script setup lang="ts">
const cookieSettingsOpen = useState<boolean>('cookie-settings-open', () => false)

onMounted(() => {
  const hash = window.location.hash || ''
  const path = window.location.pathname || '/'
  if (
    hash.includes('access_token=') &&
    hash.includes('type=magiclink') &&
    path !== '/moderation' &&
    path !== '/reset-password'
  ) {
    window.location.replace(`/moderation${hash}`)
  }
})
</script>

<template>
  <div class="site-shell">
    <SiteHeader />
    <NuxtPage />
    <SiteFooter @manage-cookies="cookieSettingsOpen = true" />
    <CookieConsent />
  </div>
</template>
