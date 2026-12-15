<script setup lang="ts">
import { readCookieConsent, saveCookieConsent, type CookieConsentChoice } from '~/composables/useCookieConsent'

const consent = useState<CookieConsentChoice | null>('cookie-consent', () => null)
const initialized = ref(false)
const settingsOpen = useState<boolean>('cookie-settings-open', () => false)

onMounted(() => {
  consent.value = readCookieConsent()
  initialized.value = true
})

function saveChoice() {
  const choice: CookieConsentChoice = { necessary: true, optional: false, updatedAt: new Date().toISOString() }
  saveCookieConsent(choice)
  consent.value = choice
  settingsOpen.value = false
}
</script>

<template>
  <aside v-if="initialized && !consent" class="cookie-banner" aria-label="Cookie notice">
    <div style="display: flex; align-items: center; gap: 0.5rem;">
      <AppIcon name="lock" :size="16" style="color: var(--color-brand);" />
      <strong>Your privacy choices</strong>
    </div>
    <p class="small">
      This site uses browser storage only to remember this choice. It does not set optional analytics or advertising cookies.
    </p>
    <div class="cookie-actions">
      <button class="btn btn-primary btn-sm" type="button" @click="saveChoice">
        Continue with necessary only
      </button>
      <button class="btn btn-secondary btn-sm" type="button" @click="settingsOpen = true">
        Manage cookies
      </button>
    </div>
  </aside>

  <div v-if="settingsOpen" class="modal-backdrop" role="presentation" @click.self="settingsOpen = false">
    <section class="modal" role="dialog" aria-modal="true" aria-labelledby="cookie-title">
      <div class="modal-header">
        <div style="display: grid; gap: 0.25rem;">
          <span class="eyebrow">Privacy settings</span>
          <h2 id="cookie-title">Manage cookies</h2>
        </div>
        <button class="icon-button" type="button" aria-label="Close cookie settings" @click="settingsOpen = false">
          <AppIcon name="x" :size="18" />
        </button>
      </div>
      <p class="small">
        Only necessary browser storage is currently used: <code>landsome_cookie_consent</code> remembers your choice.
        Optional tracking or advertising cookies are not active on Landsome.
      </p>
      <div style="display: flex; justify-content: flex-end; gap: 0.5rem; margin-top: 0.25rem;">
        <button class="btn btn-ghost btn-sm" type="button" @click="settingsOpen = false">Cancel</button>
        <button class="btn btn-primary btn-sm" type="button" @click="saveChoice">Save necessary-only choice</button>
      </div>
    </section>
  </div>
</template>
