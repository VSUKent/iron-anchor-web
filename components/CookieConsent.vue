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
    <strong>Your privacy choices</strong>
    <p class="small">This site uses browser storage only to remember this choice. It does not set optional analytics or advertising cookies.</p>
    <div class="cookie-actions">
      <button type="button" @click="saveChoice">Continue with necessary only</button>
      <button class="secondary" type="button" @click="settingsOpen = true">Manage cookies</button>
    </div>
  </aside>

  <div v-if="settingsOpen" class="modal-backdrop" role="presentation" @click.self="settingsOpen = false">
    <section class="modal" role="dialog" aria-modal="true" aria-labelledby="cookie-title">
      <div class="modal-header">
        <div>
          <span class="eyebrow">Your settings</span>
          <h2 id="cookie-title">Manage cookies</h2>
        </div>
        <button class="icon-button" type="button" aria-label="Close cookie settings" @click="settingsOpen = false">×</button>
      </div>
      <p>Only necessary browser storage is currently used: <code>landsome_cookie_consent</code> remembers your choice. Optional cookies are not active on this website.</p>
      <p class="small">Saving stores the setting in this browser. The backend is not connected to cookie choices yet.</p>
      <button type="button" @click="saveChoice">Save necessary-only choice</button>
    </section>
  </div>
</template>
