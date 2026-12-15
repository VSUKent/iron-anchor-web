<script setup lang="ts">
import type { Listing } from '~/utils/listings'

const route = useRoute()
const { get, supabaseUrl } = useLandsomeApi()
const catalog = useCatalog()
const compare = useCompareSelection()

const listing = ref<Listing | null>(null)
const loading = ref(true)
const error = ref('')
const notFound = ref(false)
const active = ref(0)
const brokenPhotos = ref<Set<number>>(new Set())

const photos = computed(() =>
  (listing.value?.photos || []).map((p) => photoUrl(supabaseUrl, p.storage_path)).filter(Boolean),
)
const mapUrl = computed(() => osmEmbedUrl(listing.value?.public_latitude, listing.value?.public_longitude))
const isRent = computed(() => listing.value?.transaction_type === 'rent')
const isVerified = computed(() => listing.value?.verification_status === 'verified')

useHead(() => ({ title: listing.value ? `${listing.value.title} | Landsome` : 'Listing | Landsome' }))

function markBroken(index: number) {
  const next = new Set(brokenPhotos.value)
  next.add(index)
  brokenPhotos.value = next
}

async function load() {
  loading.value = true
  error.value = ''
  notFound.value = false
  active.value = 0
  brokenPhotos.value = new Set()
  try {
    await catalog.load().catch(() => {})
    listing.value = await get<Listing>(`listings/${encodeURIComponent(String(route.params.id))}`)
  } catch (e: unknown) {
    const status =
      (e as { statusCode?: number; response?: { status?: number } })?.statusCode ??
      (e as { response?: { status?: number } })?.response?.status
    if (status === 404) notFound.value = true
    else error.value = e instanceof Error ? e.message : 'Could not load this listing.'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <main class="container detail-page">
    <div class="detail-topbar">
      <NuxtLink to="/listings" class="btn btn-ghost btn-sm">
        <AppIcon name="arrow-left" :size="15" />
        <span>All listings</span>
      </NuxtLink>

      <NuxtLink
        v-if="compare.ids.value.length >= 2"
        class="btn btn-secondary btn-sm"
        :to="{ path: '/compare', query: { ids: compare.ids.value.join(',') } }"
      >
        <AppIcon name="columns" :size="14" />
        <span>Compare ({{ compare.ids.value.length }})</span>
      </NuxtLink>
    </div>

    <div v-if="loading" class="detail-grid" role="status" aria-label="Loading listing">
      <div class="listing-skeleton-media detail-skeleton-hero" />
      <div class="card" style="display: grid; gap: 1rem;">
        <div class="listing-skeleton-line w-40" />
        <div class="listing-skeleton-line w-85" />
        <div class="listing-skeleton-line w-60" />
        <div class="listing-skeleton-line w-85" />
      </div>
    </div>

    <div v-else-if="notFound" class="empty-state">
      <span class="auth-status-icon brand">
        <AppIcon name="map-pin" :size="22" />
      </span>
      <h1>Listing not found</h1>
      <p class="small">This listing may have been removed or is no longer active.</p>
      <NuxtLink class="btn btn-primary btn-sm" to="/listings">Browse active listings</NuxtLink>
    </div>

    <div v-else-if="error" class="empty-state" role="alert">
      <span class="auth-status-icon danger">
        <AppIcon name="alert-triangle" :size="22" />
      </span>
      <h3>Could not load this listing</h3>
      <p class="small">{{ error }}</p>
      <button type="button" class="btn btn-primary btn-sm" @click="load">
        <AppIcon name="refresh" :size="14" />
        <span>Try again</span>
      </button>
    </div>

    <article v-else-if="listing" class="detail-layout">
      <div class="detail-grid">
        <section class="detail-gallery" aria-label="Listing photos">
          <div class="detail-gallery-main">
            <img
              v-if="photos[active] && !brokenPhotos.has(active)"
              :src="photos[active]"
              :alt="listing.title"
              @error="markBroken(active)"
            />
            <div v-else class="listing-photo-empty">
              <AppIcon name="image" :size="28" />
              <span>No photo available</span>
            </div>

            <span v-if="photos.length > 1" class="detail-photo-counter tabular">
              {{ active + 1 }} / {{ photos.length }}
            </span>
          </div>

          <div v-if="photos.length > 1" class="detail-thumbs" role="list">
            <button
              v-for="(src, i) in photos"
              :key="src"
              type="button"
              class="detail-thumb"
              :aria-label="`View photo ${i + 1}`"
              :aria-current="i === active"
              @click="active = i"
            >
              <img :src="src" alt="" loading="lazy" />
            </button>
          </div>
        </section>

        <section class="detail-panel card">
          <div class="detail-badges">
            <span class="badge" :class="isRent ? 'badge-pending' : 'badge-ink'">
              {{ isRent ? 'For Rent' : 'For Sale' }}
            </span>
            <span class="badge" :class="isVerified ? 'badge-verified' : 'badge-neutral'">
              <AppIcon :name="isVerified ? 'shield-check' : 'clock'" :size="12" />
              {{ isVerified ? 'Verified by moderators' : 'Not yet verified' }}
            </span>
          </div>

          <h1 class="detail-title">{{ listing.title }}</h1>

          <p class="detail-price tabular">
            {{ formatPrice(listing.price, listing.transaction_type, listing.price_period) }}
          </p>

          <div class="meta-grid">
            <div class="meta-box">
              <span>Barangay</span>
              <strong>{{ catalog.barangayName(listing.barangay_uuid) }}, Baybay City</strong>
            </div>
            <div class="meta-box">
              <span>Land type</span>
              <strong>{{ catalog.landTypeName(listing.land_type_uuid) }}</strong>
            </div>
            <div class="meta-box">
              <span>Lot area</span>
              <strong class="tabular">{{ formatArea(listing.area_value, listing.area_unit) }}</strong>
            </div>
            <div class="meta-box">
              <span>Verification</span>
              <strong>{{ isVerified ? 'Document reviewed' : 'Pending / Unverified' }}</strong>
            </div>
          </div>

          <div class="detail-actions">
            <button
              type="button"
              class="btn btn-full"
              :class="compare.has(listing.listing_uuid) ? 'btn-primary' : 'btn-secondary'"
              :aria-pressed="compare.has(listing.listing_uuid)"
              :disabled="!compare.has(listing.listing_uuid) && compare.ids.value.length >= MAX_COMPARE"
              @click="compare.toggle(listing.listing_uuid)"
            >
              <AppIcon :name="compare.has(listing.listing_uuid) ? 'check' : 'columns'" :size="15" />
              <span>
                {{
                  compare.has(listing.listing_uuid)
                    ? 'Added to compare'
                    : compare.ids.value.length >= MAX_COMPARE
                      ? `Compare limit (${MAX_COMPARE}) reached`
                      : 'Add to compare'
                }}
              </span>
            </button>
          </div>

          <div class="legal-note detail-app-note">
            <AppIcon name="phone" :size="16" style="flex-shrink: 0; margin-top: 0.1rem; color: var(--color-brand);" />
            <div>
              <strong style="font-family: var(--font-heading); display: block; margin-bottom: 0.15rem;">
                Direct landowner contact &amp; full parcel details
              </strong>
              <span>
                Signed-in buyers can view full road access, utilities, terrain notes, and direct landowner contact in
                the Landsome Android app. Web sign-in is coming soon.
              </span>
            </div>
          </div>
        </section>
      </div>

      <section v-if="mapUrl" class="card detail-map-card">
        <div class="detail-map-head">
          <div>
            <span class="eyebrow">
              <AppIcon name="map-pin" :size="13" />
              Approximate Area
            </span>
            <h2>Public barangay pin</h2>
          </div>
          <span class="badge badge-neutral">Coarsened for owner privacy</span>
        </div>

        <iframe
          class="detail-map-frame"
          :src="mapUrl"
          title="Approximate location map"
          loading="lazy"
          referrerpolicy="no-referrer"
        />

        <p class="small">
          This public map pin is intentionally coarsened to protect landowner privacy. Exact parcel coordinates are
          restricted.
        </p>
      </section>
    </article>
  </main>
</template>
