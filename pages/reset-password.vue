<script setup lang="ts">
const SUPABASE_URL = 'https://shratujcskhkkxjtskrh.supabase.co'
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_y4MYLE1R3-jewaZUvY1ADg_GtHnLpQk'

const accessToken = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const isSubmitting = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

onMounted(() => {
  const hash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : ''
  const hashParams = new URLSearchParams(hash)
  const queryParams = new URLSearchParams(window.location.search)
  const token = hashParams.get('access_token') || queryParams.get('access_token') || ''
  const errDesc = hashParams.get('error_description') || queryParams.get('error_description') || ''

  if (errDesc) {
    errorMessage.value = errDesc
  } else if (token) {
    accessToken.value = token
  } else {
    errorMessage.value = 'This password reset link is missing or expired. Request a new link from the Landsome app.'
  }
})

async function submitNewPassword() {
  errorMessage.value = ''
  successMessage.value = ''

  if (!accessToken.value) {
    errorMessage.value = 'Missing recovery token. Request a new password reset email from the Landsome app.'
    return
  }
  if (newPassword.value.length < 6) {
    errorMessage.value = 'Password must be at least 6 characters.'
    return
  }
  if (newPassword.value !== confirmPassword.value) {
    errorMessage.value = 'Passwords do not match.'
    return
  }

  isSubmitting.value = true
  try {
    const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${accessToken.value}`,
      },
      body: JSON.stringify({ password: newPassword.value }),
    })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) {
      errorMessage.value = payload.msg || payload.error_description || payload.message || 'Could not update password. Try requesting a fresh link.'
    } else {
      successMessage.value = 'Your Landsome password has been updated. Return to the Android app and log in with your new password.'
      newPassword.value = ''
      confirmPassword.value = ''
      accessToken.value = ''
    }
  } catch {
    errorMessage.value = 'Network error while updating your password. Please try again.'
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <section class="container legal">
    <h1>Reset your Landsome password</h1>
    <p class="lead">Enter a new password for your Landsome account.</p>

    <div class="card" style="max-width: 30rem; margin-top: 1.5rem;">
      <p v-if="successMessage" class="legal-note">{{ successMessage }}</p>
      <p v-if="errorMessage" style="color: var(--color-danger); margin-bottom: 1rem;">{{ errorMessage }}</p>

      <form v-if="!successMessage" @submit.prevent="submitNewPassword" style="display: grid; gap: 1rem;">
        <label style="display: grid; gap: 0.35rem;">
          <span>New password</span>
          <input
            v-model="newPassword"
            type="password"
            minlength="6"
            required
            autocomplete="new-password"
            style="padding: 0.7rem 0.9rem; border: 1px solid var(--color-line); border-radius: var(--radius-sm);"
          />
        </label>
        <label style="display: grid; gap: 0.35rem;">
          <span>Confirm new password</span>
          <input
            v-model="confirmPassword"
            type="password"
            minlength="6"
            required
            autocomplete="new-password"
            style="padding: 0.7rem 0.9rem; border: 1px solid var(--color-line); border-radius: var(--radius-sm);"
          />
        </label>
        <button type="submit" :disabled="isSubmitting || !accessToken">
          {{ isSubmitting ? 'Updating password...' : 'Update password' }}
        </button>
      </form>
    </div>
  </section>
</template>
