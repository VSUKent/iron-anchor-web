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
        <NuxtLink class="nav-link hide-sm" to="/">Overview</NuxtLink>
        <NuxtLink class="nav-link hide-sm" to="/privacy">Privacy</NuxtLink>
        <NuxtLink class="nav-link hide-sm" to="/terms">Terms</NuxtLink>
        <NuxtLink class="btn btn-secondary btn-sm nav-console-btn" to="/moderation">
          <AppIcon name="shield-check" :size="15" />
          <span>Moderation</span>
        </NuxtLink>
      </div>
    </nav>
  </header>
</template>
