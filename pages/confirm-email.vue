<script setup lang="ts">
const status = ref<'confirmed' | 'error'>('confirmed')
const headline = ref('Email confirmed')
const message = ref(
  'Your Landsome account email has been verified. You can now return to the Landsome Android app and log in with your email and password.',
)

onMounted(() => {
  const hash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : ''
  const hashParams = new URLSearchParams(hash)
  const queryParams = new URLSearchParams(window.location.search)
  const errDesc =
    hashParams.get('error_description') ||
    queryParams.get('error_description') ||
    hashParams.get('error') ||
    queryParams.get('error') ||
    ''

  if (errDesc) {
    status.value = 'error'
    headline.value = 'Confirmation link issue'
    message.value = `${errDesc} If you already clicked this link once, your email may already be confirmed — try logging into the Landsome Android app.`
  }
})
</script>

<template>
  <main class="container auth-shell">
    <section class="auth-card">
      <div style="display: grid; gap: 0.75rem;">
        <span :class="['auth-status-icon', status === 'confirmed' ? 'brand' : 'danger']">
          <AppIcon :name="status === 'confirmed' ? 'check-circle' : 'alert-triangle'" :size="24" />
        </span>
        <div>
          <h1 style="font-size: 1.55rem;">{{ headline }}</h1>
          <p class="small" style="margin-top: 0.3rem;">
            Landsome account verification for Baybay City land buyers, renters, and landowners.
          </p>
        </div>
      </div>

      <div :class="['alert', status === 'confirmed' ? 'alert-success' : 'alert-danger']">
        <AppIcon class="alert-icon" :name="status === 'confirmed' ? 'check-circle' : 'alert-triangle'" :size="18" />
        <span>{{ message }}</span>
      </div>

      <p class="small">
        You can safely close this browser tab and open the Landsome app on your phone.
      </p>

      <NuxtLink to="/" class="btn btn-primary btn-full">
        <span>Back to Landsome home</span>
        <AppIcon name="arrow-right" :size="15" />
      </NuxtLink>
    </section>
  </main>
</template>
