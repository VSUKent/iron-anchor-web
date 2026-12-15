<template>
  <header class="site-header">
    <nav class="nav container" aria-label="Main navigation">
      <NuxtLink class="brand" to="/" aria-label="Landsome home">
        <img
          class="brand-lockup"
          src="/landsome-lockup-color.svg"
          alt="Landsome"
          width="156"
          height="34"
        />
      </NuxtLink>

      <div class="nav-links">
        <NuxtLink class="nav-link" to="/">Overview</NuxtLink>
        <NuxtLink class="nav-link" to="/listings">Browse Land</NuxtLink>
        <NuxtLink class="nav-link" to="/privacy">Privacy</NuxtLink>
        <NuxtLink class="nav-link hide-sm" to="/terms">Terms</NuxtLink>
        <NuxtLink class="nav-link hide-sm" to="/data-deletion">Data Deletion</NuxtLink>
      </div>
    </nav>
  </header>
</template>
