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

const photos = computed(() => (listing.value?.photos || []).map(p => photoUrl(supabaseUrl, p.storage_path)).filter(Boolean))
const mapUrl = computed(() => osmEmbedUrl(listing.value?.public_latitude, listing.value?.public_longitude))
useHead(() => ({ title: listing.value ? `${listing.value.title} | Landsome` : 'Listing | Landsome' }))

async function load() {
  loading.value = true
  error.value = ''
  try {
    await catalog.load().catch(() => {})
    listing.value = await get<Listing>(`listings/${encodeURIComponent(String(route.params.id))}`)
  } catch (e: unknown) {
    const status = (e as { statusCode?: number; response?: { status?: number } })?.statusCode ?? (e as { response?: { status?: number } })?.response?.status
    if (status === 404) notFound.value = true
    else error.value = e instanceof Error ? e.message : 'Could not load this listing.'
  } finally {
    loading.value = false
  }
}
onMounted(load)
</script>

<template>
  <main class="container detail">
    <NuxtLink to="/listings" class="back">← All listings</NuxtLink>
    <p v-if="loading" class="state" role="status">Loading listing…</p>
    <div v-else-if="notFound" class="state card"><h1>Listing not found</h1><p>It may have been removed or is no longer active.</p><NuxtLink class="button" to="/listings">Browse listings</NuxtLink></div>
    <div v-else-if="error" class="state card" role="alert"><p>{{ error }}</p><button type="button" @click="load">Try again</button></div>

    <article v-else-if="listing" class="detail-grid">
      <section class="gallery">
        <div class="gallery-main">
          <img v-if="photos[active] && !brokenPhotos.has(active)" :src="photos[active]" :alt="listing.title" @error="brokenPhotos.add(active)" />
          <span v-else class="photo-empty">No photo available</span>
        </div>
        <div v-if="photos.length > 1" class="gallery-thumbs">
          <button v-for="(src, i) in photos" :key="src" type="button" class="thumb" :aria-label="`Photo ${i + 1}`" :aria-current="i === active" @click="active = i">
            <img :src="src" alt="" loading="lazy" />
          </button>
        </div>
      </section>

      <section class="detail-info">
        <div class="tags">
          <span class="tag tag-type">{{ listing.transaction_type === 'rent' ? 'For rent' : 'For sale' }}</span>
          <span v-if="listing.verification_status === 'verified'" class="tag tag-verified">Verified</span>
        </div>
        <h1>{{ listing.title }}</h1>
        <p class="listing-price big">{{ formatPrice(listing.price, listing.transaction_type, listing.price_period) }}</p>
        <dl class="facts">
          <div><dt>Barangay</dt><dd>{{ catalog.barangayName(listing.barangay_uuid) }}, Baybay City</dd></div>
          <div><dt>Land type</dt><dd>{{ catalog.landTypeName(listing.land_type_uuid) }}</dd></div>
          <div><dt>Area</dt><dd>{{ formatArea(listing.area_value, listing.area_unit) }}</dd></div>
          <div><dt>Verification</dt><dd>{{ listing.verification_status === 'verified' ? 'Verified by moderators' : 'Not yet verified' }}</dd></div>
        </dl>
        <button type="button" class="secondary" :aria-pressed="compare.has(listing.listing_uuid)" @click="compare.toggle(listing.listing_uuid)">
          {{ compare.has(listing.listing_uuid) ? 'Remove from compare' : 'Add to compare' }}
        </button>
        <p class="legal-note small">Seller contact, full details and inquiries are available in the Landsome Android app for now. Web sign-in is coming.</p>
      </section>

      <section v-if="mapUrl" class="detail-map">
        <h2>Approximate location</h2>
        <iframe :src="mapUrl" title="Approximate location map" loading="lazy" referrerpolicy="no-referrer"></iframe>
        <p class="small">The public pin is intentionally approximate. Exact location is restricted.</p>
      </section>
    </article>
  </main>
</template>
