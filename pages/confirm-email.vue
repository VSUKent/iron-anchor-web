<script setup lang="ts">
const status = ref<'confirmed' | 'error'>('confirmed')
const headline = ref('Email confirmed!')
const message = ref(
  'Your Landsome account email has been verified. You can now return to the Landsome Android app and log in with your email and password.'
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
  <section class="container legal">
    <h1>{{ headline }}</h1>
    <p class="lead">Landsome account verification for Baybay City land buyers, renters, and landowners.</p>

    <div class="card" style="max-width: 32rem; margin-top: 1.5rem;">
      <p
        v-if="status === 'confirmed'"
        class="legal-note"
        style="margin-bottom: 1rem;"
      >
        {{ message }}
      </p>
      <p
        v-else
        style="color: var(--color-danger); margin-bottom: 1rem;"
      >
        {{ message }}
      </p>

      <p style="font-size: 0.95rem; opacity: 0.85; margin-bottom: 1.25rem;">
        You can safely close this browser tab and open the Landsome app on your phone.
      </p>

      <NuxtLink to="/" class="button">
        Back to Landsome home
      </NuxtLink>
    </div>
  </section>
</template>
