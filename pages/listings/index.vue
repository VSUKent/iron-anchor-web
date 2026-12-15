<script setup lang="ts">
import type { Listing, ListingFilters } from '~/utils/listings'

useHead({ title: 'Browse land | Landsome' })
const { get } = useLandsomeApi()
const catalog = useCatalog()
const compare = useCompareSelection()

const blank = (): ListingFilters => ({ q: '', barangay_uuid: '', land_type_uuid: '', transaction_type: '', min_price: '', max_price: '', min_area: '', max_area: '' })
const form = reactive<ListingFilters>(blank())
const applied = ref<ListingFilters>(blank())
const page = ref(1)
const listings = ref<Listing[]>([])
const loading = ref(true)
const error = ref('')
const hasNext = computed(() => listings.value.length === PAGE_SIZE)
const priceError = computed(() => priceRangeError(form.min_price, form.max_price))

async function fetchPage() {
  loading.value = true
  error.value = ''
  try {
    listings.value = await get<Listing[]>('listings', buildListingQuery(applied.value, page.value))
  } catch (e) {
    listings.value = []
    error.value = e instanceof Error ? e.message : 'Could not load listings.'
  } finally {
    loading.value = false
  }
}
function search() {
  if (priceError.value) return
  applied.value = { ...form }
  page.value = 1
  fetchPage()
}
function reset() {
  Object.assign(form, blank())
  search()
}
function go(delta: number) {
  page.value = Math.max(1, page.value + delta)
  fetchPage()
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

onMounted(async () => {
  catalog.load().catch(() => {})
  await fetchPage()
})
</script>

<template>
  <main class="container browse">
    <header class="browse-head">
      <h1>Browse land in Baybay City</h1>
      <p class="lead">Search active listings by barangay, land type, price and size.</p>
    </header>

    <form class="filters card" @submit.prevent="search">
      <label class="field wide">Search title<input v-model="form.q" type="search" placeholder="e.g. coconut, lot, farm" /></label>
      <label class="field">Barangay
        <select v-model="form.barangay_uuid"><option value="">All barangays</option>
          <option v-for="b in catalog.barangays.value" :key="b.barangay_uuid" :value="b.barangay_uuid">{{ b.name }}</option></select>
      </label>
      <label class="field">Land type
        <select v-model="form.land_type_uuid"><option value="">All types</option>
          <option v-for="t in catalog.landTypes.value" :key="t.land_type_uuid" :value="t.land_type_uuid">{{ t.name }}</option></select>
      </label>
      <label class="field">Sale or rent
        <select v-model="form.transaction_type"><option value="">Sale or rent</option><option value="sale">For sale</option><option value="rent">For rent</option></select>
      </label>
      <label class="field">Min price (₱)<input v-model="form.min_price" type="number" min="0" inputmode="decimal" /></label>
      <label class="field">Max price (₱)<input v-model="form.max_price" type="number" min="0" inputmode="decimal" /></label>
      <label class="field">Min area<input v-model="form.min_area" type="number" min="0" inputmode="decimal" /></label>
      <label class="field">Max area<input v-model="form.max_area" type="number" min="0" inputmode="decimal" /></label>
      <p v-if="priceError" class="form-error wide" role="alert">{{ priceError }}</p>
      <div class="filter-actions wide">
        <button type="submit" :disabled="!!priceError">Search</button>
        <button type="button" class="secondary" @click="reset">Clear</button>
      </div>
    </form>

    <p v-if="loading" class="state" role="status">Loading listings…</p>
    <div v-else-if="error" class="state card" role="alert">
      <p>{{ error }}</p><button type="button" @click="fetchPage">Try again</button>
    </div>
    <p v-else-if="!listings.length" class="state">{{ page > 1 ? 'No more listings.' : 'No listings match these filters yet.' }}</p>
    <div v-else class="listing-grid">
      <ListingCard
        v-for="l in listings" :key="l.listing_uuid" :listing="l"
        :barangay="catalog.barangayName(l.barangay_uuid)" :land-type="catalog.landTypeName(l.land_type_uuid)"
        :selected="compare.has(l.listing_uuid)" :compare-full="compare.ids.value.length >= MAX_COMPARE"
        @toggle-compare="compare.toggle"
      />
    </div>

    <nav v-if="!loading && !error && (page > 1 || hasNext)" class="pager" aria-label="Pages">
      <button type="button" class="secondary" :disabled="page === 1" @click="go(-1)">Previous</button>
      <span class="small">Page {{ page }}</span>
      <button type="button" class="secondary" :disabled="!hasNext" @click="go(1)">Next</button>
    </nav>

    <div v-if="compare.ids.value.length" class="compare-bar" role="region" aria-label="Compare selection">
      <span>{{ compare.ids.value.length }} selected (max {{ MAX_COMPARE }})</span>
      <NuxtLink v-if="compare.ids.value.length >= 2" class="button" :to="{ path: '/compare', query: { ids: compare.ids.value.join(',') } }">Compare listings</NuxtLink>
      <span v-else class="small">Pick at least 2</span>
    </div>
  </main>
</template>
