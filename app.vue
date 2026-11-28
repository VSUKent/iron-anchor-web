<script setup lang="ts">
const cookieSettingsOpen = useState<boolean>('cookie-settings-open', () => false)
</script>

<template>
  <div class="site-shell">
    <SiteHeader />
    <NuxtPage />
    <SiteFooter @manage-cookies="cookieSettingsOpen = true" />
    <CookieConsent />
  </div>
</template>
