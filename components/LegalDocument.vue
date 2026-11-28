<script setup lang="ts">
defineProps<{ title: string; intro: string }>()
</script>

<template>
  <main class="container legal">
    <span class="eyebrow">Landsome · Iron Anchor</span>
    <h1>{{ title }}</h1>
    <p class="legal-meta">Effective date: November 28, 2026 · Contact: <a href="mailto:ironanchor.team@gmail.com">ironanchor.team@gmail.com</a></p>
    <p class="lead">{{ intro }}</p>
    <slot />
  </main>
</template>
