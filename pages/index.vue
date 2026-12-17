<script setup lang="ts">
const DEMO_VIDEO_ID = 'j2aEtkL8ri4'
const DEMO_VIDEO_TITLE = 'Landsome — Verified Land & Property Marketplace in Baybay City'

const isDemoPlaying = ref(false)

function handleWatchDemo() {
  isDemoPlaying.value = true

  if (typeof window === 'undefined') return
  const showcase = document.getElementById('demo-showcase')
  if (!showcase) return

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  showcase.scrollIntoView({
    behavior: prefersReducedMotion ? 'auto' : 'smooth',
    block: 'center',
  })
}
</script>

<template>
  <main>
    <section class="hero">
      <div class="container hero-grid">
        <div class="hero-copy">
          <span class="eyebrow-pill">
            <span class="eyebrow-dot" />
            Baybay City, Leyte · Local Land Discovery
          </span>

          <h1>
            Find your <span class="editorial-accent">ground</span> in Baybay City.
          </h1>

          <p class="lead">
            Landsome connects local land buyers, renters, and landowners across all 92 barangays of Baybay City — with
            moderator-reviewed supporting titles, live street and satellite maps, and direct owner contact.
          </p>

          <div class="hero-actions">
            <NuxtLink class="btn btn-primary btn-lg" to="/listings">
              <AppIcon name="compass" :size="17" />
              <span>Browse Land</span>
            </NuxtLink>
            <button class="btn btn-secondary btn-lg" type="button" @click="handleWatchDemo">
              <AppIcon name="play" :size="15" />
              <span>Watch Demo</span>
            </button>
          </div>

          <div class="hero-metrics">
            <div class="hero-metric">
              <strong>92</strong>
              <span>Official Baybay barangays</span>
            </div>
            <div class="hero-metric">
              <strong>Sale &amp; Rent</strong>
              <span>Direct landowner listings</span>
            </div>
            <div class="hero-metric">
              <strong>Private Docs</strong>
              <span>Title review by moderators</span>
            </div>
          </div>
        </div>

        <aside class="showcase-card" aria-label="Platform highlights">
          <div class="showcase-header">
            <div>
              <span class="xs" style="display: block; text-transform: uppercase; letter-spacing: 0.08em; font-weight: 700;">
                Built for local trust
              </span>
              <h3 style="margin-top: 0.15rem;">How Landsome protects buyers &amp; owners</h3>
            </div>
            <span class="badge badge-verified">
              <AppIcon name="shield-check" :size="13" />
              Verified Flow
            </span>
          </div>

          <div class="showcase-row">
            <span class="showcase-icon brand">
              <AppIcon name="map-pin" :size="18" />
            </span>
            <div>
              <strong style="font-family: var(--font-heading); font-size: 0.92rem; display: block;">
                Coarsened public map pins
              </strong>
              <p class="small">
                Public browse maps display approximate barangay areas to protect landowner privacy until buyers sign in.
              </p>
            </div>
          </div>

          <div class="showcase-row">
            <span class="showcase-icon amber">
              <AppIcon name="file-text" :size="18" />
            </span>
            <div>
              <strong style="font-family: var(--font-heading); font-size: 0.92rem; display: block;">
                Document-backed verification badges
              </strong>
              <p class="small">
                Landowners upload private title or tax declarations for team moderators to inspect before awarding Verified status.
              </p>
            </div>
          </div>

          <div class="showcase-row">
            <span class="showcase-icon">
              <AppIcon name="phone" :size="18" />
            </span>
            <div>
              <strong style="font-family: var(--font-heading); font-size: 0.92rem; display: block;">
                Direct contact, zero middlemen
              </strong>
              <p class="small">
                Signed-in buyers reach verified landowners directly by phone or Messenger without cluttered in-app messaging.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </section>

    <VideoShowcase
      v-model:playing="isDemoPlaying"
      :video-id="DEMO_VIDEO_ID"
      :title="DEMO_VIDEO_TITLE"
    />

    <section id="capabilities" class="container section">
      <div class="section-header">
        <span class="eyebrow">Platform Capabilities</span>
        <h2>Clearer land discovery, from first map search to verified contact.</h2>
        <p class="small">
          Designed around real Baybay City property workflows — calm neutral screens, reliable barangay filtering, and transparent verification states.
        </p>
      </div>

      <div class="feature-grid">
        <article class="feature-card">
          <span class="feature-icon">
            <AppIcon name="compass" :size="20" />
          </span>
          <h3>Search all 92 barangays</h3>
          <p class="small">
            Filter parcels by barangay, sale or rent type, land classification, and price range — then switch between list view and maximizable live street or satellite maps.
          </p>
        </article>

        <article class="feature-card">
          <span class="feature-icon">
            <AppIcon name="layers" :size="20" />
          </span>
          <h3>Real photos &amp; structured details</h3>
          <p class="small">
            Compare saved parcels side by side with camera or gallery photos, lot area, road access, utilities, terrain, and landowner-provided map guides.
          </p>
        </article>

        <article class="feature-card">
          <span class="feature-icon">
            <AppIcon name="shield-check" :size="20" />
          </span>
          <h3>Human moderation &amp; privacy</h3>
          <p class="small">
            Dedicated moderators review supporting documents and community reports while supporting full account deletion and transparent privacy controls.
          </p>
        </article>
      </div>
    </section>

    <section class="trust-band">
      <div class="container trust-band-inner">
        <div style="display: grid; gap: 0.35rem; max-width: 38rem;">
          <span class="eyebrow">Data Privacy &amp; Compliance</span>
          <h3 style="font-size: 1.2rem;">Transparent policies for every Baybay City user</h3>
          <p class="small">
            Review how Landsome handles property documents, session storage, and permanent account data deletion, or reach out to our team.
          </p>
        </div>

        <div style="display: flex; flex-wrap: wrap; gap: 0.6rem;">
          <a class="btn btn-brand-soft" href="mailto:ironanchor.team@gmail.com?subject=Landsome%20inquiry">
            <AppIcon name="mail" :size="15" />
            <span>Contact the Landsome team</span>
          </a>
          <NuxtLink class="btn btn-secondary" to="/privacy">Privacy Policy</NuxtLink>
          <NuxtLink class="btn btn-secondary" to="/data-deletion">Data Deletion</NuxtLink>
          <NuxtLink class="btn btn-ghost" to="/terms">
            <span>Terms of Service</span>
            <AppIcon name="arrow-right" :size="15" />
          </NuxtLink>
        </div>
      </div>
    </section>
  </main>
</template>
