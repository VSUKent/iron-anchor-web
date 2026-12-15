<script setup lang="ts">
const emit = defineEmits<{ manageCookies: [] }>()
</script>

<template>
  <footer class="site-footer">
    <div class="container footer-row">
      <nav class="footer-links" aria-label="Legal and privacy">
        <NuxtLink to="/listings">Browse land</NuxtLink>
        <NuxtLink to="/privacy">Privacy</NuxtLink>
        <NuxtLink to="/terms">Terms</NuxtLink>
        <NuxtLink to="/cookies">Cookies</NuxtLink>
        <NuxtLink to="/data-deletion">Data deletion</NuxtLink>
        <button class="secondary" type="button" @click="emit('manageCookies')">Manage cookies</button>
      </nav>
      <span class="copyright">© {{ new Date().getFullYear() }} Landsome. All rights reserved.</span>
    </div>
  </footer>
</template>
