<script setup lang="ts">
import type { Listing, ListingFilters } from '~/utils/listings'

useHead({ title: 'Browse Land | Landsome' })

const { get } = useLandsomeApi()
const catalog = useCatalog()
const compare = useCompareSelection()

const blank = (): ListingFilters => ({
  q: '',
  barangay_uuid: '',
  land_type_uuid: '',
  transaction_type: '',
  min_price: '',
  max_price: '',
  min_area: '',
  max_area: '',
})

const form = reactive<ListingFilters>(blank())
const applied = ref<ListingFilters>(blank())
const showAdvanced = ref(false)
const page = ref(1)
const listings = ref<Listing[]>([])
const loading = ref(true)
const error = ref('')

const hasNext = computed(() => listings.value.length === PAGE_SIZE)
const priceError = computed(() => priceRangeError(form.min_price, form.max_price))
const areaError = computed(() => areaRangeError(form.min_area, form.max_area))
const validationError = computed(() => priceError.value || areaError.value)

const advancedFilterCount = computed(() => {
  return [form.min_price, form.max_price, form.min_area, form.max_area].filter((v) => String(v ?? '').trim() !== '')
    .length
})

const hasActiveFilters = computed(() => {
  return Object.values(applied.value).some((v) => String(v ?? '').trim() !== '')
})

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
  if (validationError.value) return
  applied.value = { ...form }
  page.value = 1
  fetchPage()
}

function setTransaction(type: '' | 'sale' | 'rent') {
  form.transaction_type = type
  search()
}

function reset() {
  Object.assign(form, blank())
  showAdvanced.value = false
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
  <main class="browse-page">
    <section class="browse-hero">
      <div class="container browse-hero-inner">
        <div class="browse-hero-copy">
          <span class="eyebrow-pill">
            <span class="eyebrow-dot" />
            Baybay City, Leyte · Public Marketplace
          </span>
          <h1>
            Browse <span class="editorial-accent">land</span> across Baybay City.
          </h1>
          <p class="lead">
            Explore active lots and farmland for sale or rent across all 92 barangays. Filter by location, land type,
            price, and lot size — or select up to {{ MAX_COMPARE }} parcels to compare side by side.
          </p>
        </div>

        <div v-if="!loading && !error" class="browse-summary-chip tabular">
          <strong>{{ listings.length }}</strong>
          <span>{{ listings.length === 1 ? 'listing on this page' : 'listings on this page' }}</span>
        </div>
      </div>
    </section>

    <section class="container browse-content">
      <form class="browse-filter-card" @submit.prevent="search">
        <div class="browse-filter-top">
          <div class="input-wrap browse-search-wrap">
            <span class="input-leading">
              <AppIcon name="search" :size="16" />
            </span>
            <input
              v-model="form.q"
              type="search"
              class="input has-leading"
              placeholder="Search titles, e.g. coconut, residential, commercial..."
              aria-label="Search listing titles"
            />
          </div>

          <div class="filter-pills browse-tx-pills" role="group" aria-label="Listing type">
            <button
              type="button"
              class="filter-pill"
              :class="{ active: form.transaction_type === '' }"
              @click="setTransaction('')"
            >
              All
            </button>
            <button
              type="button"
              class="filter-pill"
              :class="{ active: form.transaction_type === 'sale' }"
              @click="setTransaction('sale')"
            >
              For Sale
            </button>
            <button
              type="button"
              class="filter-pill"
              :class="{ active: form.transaction_type === 'rent' }"
              @click="setTransaction('rent')"
            >
              For Rent
            </button>
          </div>
        </div>

        <div class="browse-filter-row">
          <label class="field">
            <span class="field-label">Barangay</span>
            <select v-model="form.barangay_uuid" class="input" @change="search">
              <option value="">All barangays</option>
              <option v-for="b in catalog.barangays.value" :key="b.barangay_uuid" :value="b.barangay_uuid">
                {{ b.name }}
              </option>
            </select>
          </label>

          <label class="field">
            <span class="field-label">Land type</span>
            <select v-model="form.land_type_uuid" class="input" @change="search">
              <option value="">All land types</option>
              <option v-for="t in catalog.landTypes.value" :key="t.land_type_uuid" :value="t.land_type_uuid">
                {{ t.name }}
              </option>
            </select>
          </label>

          <div class="browse-filter-controls">
            <button
              type="button"
              class="btn btn-secondary"
              :aria-expanded="showAdvanced"
              @click="showAdvanced = !showAdvanced"
            >
              <AppIcon name="sliders" :size="15" />
              <span>Price &amp; Area</span>
              <span v-if="advancedFilterCount" class="browse-count-dot tabular">{{ advancedFilterCount }}</span>
            </button>

            <button type="submit" class="btn btn-primary" :disabled="!!validationError">
              <AppIcon name="search" :size="15" />
              <span>Search</span>
            </button>

            <button
              v-if="hasActiveFilters || advancedFilterCount"
              type="button"
              class="btn btn-ghost"
              @click="reset"
            >
              Reset
            </button>
          </div>
        </div>

        <div v-if="showAdvanced" class="browse-advanced-drawer">
          <label class="field">
            <span class="field-label">Min price (₱)</span>
            <input v-model="form.min_price" class="input tabular" type="number" min="0" inputmode="decimal" placeholder="0" />
          </label>
          <label class="field">
            <span class="field-label">Max price (₱)</span>
            <input v-model="form.max_price" class="input tabular" type="number" min="0" inputmode="decimal" placeholder="Any" />
          </label>
          <label class="field">
            <span class="field-label">Min area</span>
            <input v-model="form.min_area" class="input tabular" type="number" min="0" inputmode="decimal" placeholder="0" />
          </label>
          <label class="field">
            <span class="field-label">Max area</span>
            <input v-model="form.max_area" class="input tabular" type="number" min="0" inputmode="decimal" placeholder="Any" />
          </label>
        </div>

        <div v-if="validationError" class="alert alert-danger" role="alert">
          <AppIcon class="alert-icon" name="alert-triangle" :size="16" />
          <span>{{ validationError }}</span>
        </div>
      </form>

      <div v-if="loading" class="listing-grid" role="status" aria-label="Loading listings">
        <div v-for="n in 6" :key="n" class="listing-skeleton">
          <div class="listing-skeleton-media" />
          <div class="listing-skeleton-body">
            <div class="listing-skeleton-line w-40" />
            <div class="listing-skeleton-line w-85" />
            <div class="listing-skeleton-line w-60" />
          </div>
        </div>
      </div>

      <div v-else-if="error" class="empty-state" role="alert">
        <span class="auth-status-icon danger">
          <AppIcon name="alert-triangle" :size="22" />
        </span>
        <h3>Unable to load listings</h3>
        <p class="small" style="max-width: 30rem;">{{ error }}</p>
        <button type="button" class="btn btn-primary btn-sm" @click="fetchPage">
          <AppIcon name="refresh" :size="14" />
          <span>Try again</span>
        </button>
      </div>

      <div v-else-if="!listings.length" class="empty-state">
        <span class="auth-status-icon brand">
          <AppIcon name="compass" :size="22" />
        </span>
        <h3>{{ page > 1 ? 'No more listings' : 'No matching listings found' }}</h3>
        <p class="small" style="max-width: 30rem;">
          {{
            page > 1
              ? 'You have reached the end of the current search results.'
              : 'Try broadening your barangay, land type, price, or area filters.'
          }}
        </p>
        <div style="display: flex; gap: 0.6rem; flex-wrap: wrap; justify-content: center;">
          <button v-if="page > 1" type="button" class="btn btn-secondary btn-sm" @click="go(-1)">
            <AppIcon name="chevron-left" :size="15" />
            <span>Previous page</span>
          </button>
          <button v-if="hasActiveFilters" type="button" class="btn btn-primary btn-sm" @click="reset">
            Reset filters
          </button>
        </div>
      </div>

      <div v-else class="listing-grid">
        <ListingCard
          v-for="l in listings"
          :key="l.listing_uuid"
          :listing="l"
          :barangay="catalog.barangayName(l.barangay_uuid)"
          :land-type="catalog.landTypeName(l.land_type_uuid)"
          :selected="compare.has(l.listing_uuid)"
          :compare-full="compare.ids.value.length >= MAX_COMPARE"
          @toggle-compare="compare.toggle"
        />
      </div>

      <nav v-if="!loading && !error && (page > 1 || hasNext)" class="browse-pager" aria-label="Pagination">
        <button type="button" class="btn btn-secondary btn-sm" :disabled="page === 1" @click="go(-1)">
          <AppIcon name="chevron-left" :size="15" />
          <span>Previous</span>
        </button>
        <span class="small tabular">Page {{ page }}</span>
        <button type="button" class="btn btn-secondary btn-sm" :disabled="!hasNext" @click="go(1)">
          <span>Next</span>
          <AppIcon name="chevron-right" :size="15" />
        </button>
      </nav>
    </section>

    <div v-if="compare.ids.value.length" class="compare-dock-wrap">
      <div class="compare-dock" role="region" aria-label="Compare selection">
        <div class="compare-dock-info">
          <span class="compare-dock-badge tabular">{{ compare.ids.value.length }} / {{ MAX_COMPARE }}</span>
          <div>
            <strong>Compare listings</strong>
            <span class="compare-dock-hint">
              {{
                compare.ids.value.length >= 2
                  ? 'Ready for side-by-side comparison'
                  : 'Select at least 1 more listing to compare'
              }}
            </span>
          </div>
        </div>

        <div class="compare-dock-actions">
          <button type="button" class="compare-dock-clear" @click="compare.clear()">Clear</button>
          <NuxtLink
            v-if="compare.ids.value.length >= 2"
            class="btn btn-primary btn-sm"
            :to="{ path: '/compare', query: { ids: compare.ids.value.join(',') } }"
          >
            <AppIcon name="columns" :size="14" />
            <span>Compare ({{ compare.ids.value.length }})</span>
          </NuxtLink>
        </div>
      </div>
    </div>
  </main>
</template>
