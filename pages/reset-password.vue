<script setup lang="ts">
const SUPABASE_URL = 'https://shratujcskhkkxjtskrh.supabase.co'
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_y4MYLE1R3-jewaZUvY1ADg_GtHnLpQk'

const accessToken = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const showNewPassword = ref(false)
const showConfirmPassword = ref(false)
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
      errorMessage.value =
        payload.msg || payload.error_description || payload.message || 'Could not update password. Try requesting a fresh link.'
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
  <main class="container auth-shell">
    <section class="auth-card">
      <div style="display: grid; gap: 0.75rem;">
        <span :class="['auth-status-icon', successMessage ? 'brand' : errorMessage && !accessToken ? 'danger' : 'brand']">
          <AppIcon :name="successMessage ? 'check-circle' : 'lock'" :size="22" />
        </span>
        <div>
          <h1 style="font-size: 1.55rem;">Reset your password</h1>
          <p class="small" style="margin-top: 0.3rem;">
            Choose a new password for your Landsome account (at least 6 characters).
          </p>
        </div>
      </div>

      <div v-if="successMessage" class="alert alert-success">
        <AppIcon class="alert-icon" name="check-circle" :size="18" />
        <span>{{ successMessage }}</span>
      </div>

      <div v-if="errorMessage" class="alert alert-danger">
        <AppIcon class="alert-icon" name="alert-triangle" :size="18" />
        <span>{{ errorMessage }}</span>
      </div>

      <form v-if="!successMessage" style="display: grid; gap: 1rem;" @submit.prevent="submitNewPassword">
        <label class="field">
          <span class="field-label">New password</span>
          <div class="input-wrap">
            <span class="input-leading"><AppIcon name="lock" :size="16" /></span>
            <input
              v-model="newPassword"
              class="input has-leading has-trailing"
              :type="showNewPassword ? 'text' : 'password'"
              minlength="6"
              required
              autocomplete="new-password"
              placeholder="Enter new password"
            />
            <button
              class="input-trailing-btn"
              type="button"
              :aria-label="showNewPassword ? 'Hide password' : 'Show password'"
              @click="showNewPassword = !showNewPassword"
            >
              <AppIcon :name="showNewPassword ? 'eye-off' : 'eye'" :size="16" />
            </button>
          </div>
        </label>

        <label class="field">
          <span class="field-label">Confirm new password</span>
          <div class="input-wrap">
            <span class="input-leading"><AppIcon name="lock" :size="16" /></span>
            <input
              v-model="confirmPassword"
              class="input has-leading has-trailing"
              :type="showConfirmPassword ? 'text' : 'password'"
              minlength="6"
              required
              autocomplete="new-password"
              placeholder="Re-enter new password"
            />
            <button
              class="input-trailing-btn"
              type="button"
              :aria-label="showConfirmPassword ? 'Hide password' : 'Show password'"
              @click="showConfirmPassword = !showConfirmPassword"
            >
              <AppIcon :name="showConfirmPassword ? 'eye-off' : 'eye'" :size="16" />
            </button>
          </div>
        </label>

        <button class="btn btn-primary btn-full" type="submit" :disabled="isSubmitting || !accessToken">
          <AppIcon v-if="isSubmitting" class="spin" name="refresh" :size="16" />
          <span>{{ isSubmitting ? 'Updating password...' : 'Update password' }}</span>
        </button>
      </form>

      <NuxtLink v-else to="/" class="btn btn-secondary btn-full">
        <span>Back to Landsome home</span>
        <AppIcon name="arrow-right" :size="15" />
      </NuxtLink>
    </section>
  </main>
</template>
