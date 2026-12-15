<script setup lang="ts">
const emit = defineEmits<{ manageCookies: [] }>()
</script>

<template>
  <footer class="site-footer">
    <div class="container footer-row">
      <div class="footer-brand">
        <img
          class="footer-lockup"
          src="/landsome-lockup-reversed.svg"
          alt="Landsome"
          width="136"
          height="30"
        />
        <span class="copyright">© {{ new Date().getFullYear() }} Landsome · Baybay City, Leyte. All rights reserved.</span>
      </div>

      <nav class="footer-links" aria-label="Legal and privacy">
        <NuxtLink to="/listings">Browse land</NuxtLink>
        <NuxtLink to="/privacy">Privacy</NuxtLink>
        <NuxtLink to="/terms">Terms</NuxtLink>
        <NuxtLink to="/cookies">Cookies</NuxtLink>
        <NuxtLink to="/data-deletion">Data deletion</NuxtLink>
        <NuxtLink to="/moderation">Moderation</NuxtLink>
        <button class="footer-cookie-btn" type="button" @click="emit('manageCookies')">
          Manage cookies
        </button>
      </nav>
    </div>
  </footer>
</template>
