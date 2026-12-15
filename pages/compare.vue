<script setup lang="ts">
import type { Listing } from '~/utils/listings'

useHead({ title: 'Compare listings | Landsome' })
const route = useRoute()
const { get, supabaseUrl } = useLandsomeApi()
const catalog = useCatalog()
const rows = ref<Listing[]>([])
const loading = ref(true)
const error = ref('')
const ids = computed(() => parseCompareIds(route.query.ids))

onMounted(async () => {
  if (ids.value.length < 2) { loading.value = false; return }
  try {
    await catalog.load().catch(() => {})
    const data = await get<Listing[]>('listings/compare', { listing_uuid: ids.value })
    rows.value = ids.value.map(id => data.find(r => r.listing_uuid === id)).filter((r): r is Listing => !!r)
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Could not compare these listings.'
  } finally {
    loading.value = false
  }
})
const lines: Array<{ label: string; value: (l: Listing) => string }> = [
  { label: 'Price', value: l => formatPrice(l.price, l.transaction_type, l.price_period) },
  { label: 'Sale or rent', value: l => (l.transaction_type === 'rent' ? 'For rent' : 'For sale') },
  { label: 'Area', value: l => formatArea(l.area_value, l.area_unit) },
  { label: 'Land type', value: l => catalog.landTypeName(l.land_type_uuid) },
  { label: 'Barangay', value: l => catalog.barangayName(l.barangay_uuid) },
  { label: 'Verification', value: l => (l.verification_status === 'verified' ? 'Verified' : 'Not yet verified') },
]
</script>

<template>
  <main class="container browse">
    <NuxtLink to="/listings" class="back">← All listings</NuxtLink>
    <h1>Compare listings</h1>
    <p v-if="loading" class="state" role="status">Loading…</p>
    <div v-else-if="ids.length < 2" class="state card"><p>Choose 2 to {{ MAX_COMPARE }} listings from the browse page to compare them.</p><NuxtLink class="button" to="/listings">Browse listings</NuxtLink></div>
    <div v-else-if="error" class="state card" role="alert"><p>{{ error }}</p></div>
    <p v-else-if="rows.length < 2" class="state">Some of these listings are no longer available.</p>
    <div v-else class="table-wrap">
      <table class="compare-table">
        <thead><tr><th scope="col"><span class="sr-only">Detail</span></th>
          <th v-for="l in rows" :key="l.listing_uuid" scope="col">
            <img v-if="l.photos?.[0]" :src="photoUrl(supabaseUrl, l.photos[0].storage_path)" :alt="l.title" loading="lazy" />
            <NuxtLink :to="`/listings/${l.listing_uuid}`">{{ l.title }}</NuxtLink></th></tr></thead>
        <tbody><tr v-for="line in lines" :key="line.label"><th scope="row">{{ line.label }}</th><td v-for="l in rows" :key="l.listing_uuid">{{ line.value(l) }}</td></tr></tbody>
      </table>
    </div>
  </main>
</template>
