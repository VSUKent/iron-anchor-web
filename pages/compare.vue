<script setup lang="ts">
import type { Listing } from '~/utils/listings'

useHead({ title: 'Compare Listings | Landsome' })

const route = useRoute()
const router = useRouter()
const { get, supabaseUrl } = useLandsomeApi()
const catalog = useCatalog()
const compare = useCompareSelection()

const rows = ref<Listing[]>([])
const loading = ref(true)
const error = ref('')
const ids = computed(() => parseCompareIds(route.query.ids))

async function loadComparison() {
  loading.value = true
  error.value = ''
  if (ids.value.length < 2) {
    rows.value = []
    loading.value = false
    return
  }
  try {
    await catalog.load().catch(() => {})
    const data = await get<Listing[]>('listings/compare', { listing_uuid: ids.value })
    rows.value = ids.value
      .map((id) => data.find((r) => r.listing_uuid === id))
      .filter((r): r is Listing => !!r)
  } catch (e) {
    rows.value = []
    error.value = e instanceof Error ? e.message : 'Could not compare these listings.'
  } finally {
    loading.value = false
  }
}

function removeListing(id: string) {
  compare.remove(id)
  const remaining = ids.value.filter((x) => x !== id)
  router.replace({ path: '/compare', query: remaining.length ? { ids: remaining.join(',') } : {} })
}

watch(ids, loadComparison, { immediate: true })
</script>

<template>
  <main class="container compare-page">
    <div class="detail-topbar">
      <NuxtLink to="/listings" class="btn btn-ghost btn-sm">
        <AppIcon name="arrow-left" :size="15" />
        <span>All listings</span>
      </NuxtLink>
    </div>

    <header class="compare-head">
      <span class="eyebrow">Side-by-Side Comparison</span>
      <h1>
        Compare <span class="editorial-accent">parcels</span> at a glance.
      </h1>
      <p class="small">Review price, transaction type, lot area, classification, barangay, and verification status.</p>
    </header>

    <div v-if="loading" class="empty-state" role="status">
      <AppIcon name="refresh" :size="22" class="spin" />
      <p class="small">Loading comparison…</p>
    </div>

    <div v-else-if="ids.length < 2" class="empty-state">
      <span class="auth-status-icon brand">
        <AppIcon name="columns" :size="22" />
      </span>
      <h3>Choose 2 to {{ MAX_COMPARE }} listings to compare</h3>
      <p class="small">Pick parcels from the Browse Land page using the Compare button on each card.</p>
      <NuxtLink class="btn btn-primary btn-sm" to="/listings">Browse land</NuxtLink>
    </div>

    <div v-else-if="error" class="empty-state" role="alert">
      <span class="auth-status-icon danger">
        <AppIcon name="alert-triangle" :size="22" />
      </span>
      <h3>Could not load comparison</h3>
      <p class="small">{{ error }}</p>
      <button type="button" class="btn btn-primary btn-sm" @click="loadComparison">
        <AppIcon name="refresh" :size="14" />
        <span>Try again</span>
      </button>
    </div>

    <div v-else-if="rows.length < 2" class="empty-state">
      <span class="auth-status-icon brand">
        <AppIcon name="columns" :size="22" />
      </span>
      <h3>Some listings are no longer available</h3>
      <p class="small">At least two active listings are needed for a side-by-side comparison.</p>
      <NuxtLink class="btn btn-primary btn-sm" to="/listings">Back to Browse Land</NuxtLink>
    </div>

    <div v-else class="compare-table-card">
      <div class="compare-table-scroll">
        <table class="compare-table">
          <thead>
            <tr>
              <th scope="col" class="compare-label-col">
                <span class="xs" style="text-transform: uppercase; letter-spacing: 0.08em; font-weight: 700;">
                  Detail
                </span>
              </th>
              <th v-for="l in rows" :key="l.listing_uuid" scope="col" class="compare-item-col">
                <div class="compare-col-head">
                  <div class="compare-col-photo">
                    <img
                      v-if="l.photos?.[0]"
                      :src="photoUrl(supabaseUrl, l.photos[0].storage_path)"
                      :alt="l.title"
                      loading="lazy"
                    />
                    <div v-else class="listing-photo-empty">
                      <AppIcon name="image" :size="20" />
                    </div>
                  </div>
                  <div class="compare-col-title-row">
                    <NuxtLink :to="`/listings/${l.listing_uuid}`" class="compare-col-title">
                      {{ l.title }}
                    </NuxtLink>
                    <button
                      type="button"
                      class="icon-button compare-remove-btn"
                      :aria-label="`Remove ${l.title} from comparison`"
                      @click="removeListing(l.listing_uuid)"
                    >
                      <AppIcon name="x" :size="14" />
                    </button>
                  </div>
                </div>
              </th>
            </tr>
          </thead>

          <tbody>
            <tr>
              <th scope="row" class="compare-label-col">Price</th>
              <td v-for="l in rows" :key="l.listing_uuid" class="compare-price-cell tabular">
                {{ formatPrice(l.price, l.transaction_type, l.price_period) }}
              </td>
            </tr>
            <tr>
              <th scope="row" class="compare-label-col">Listing type</th>
              <td v-for="l in rows" :key="l.listing_uuid">
                <span class="badge" :class="l.transaction_type === 'rent' ? 'badge-pending' : 'badge-ink'">
                  {{ l.transaction_type === 'rent' ? 'For Rent' : 'For Sale' }}
                </span>
              </td>
            </tr>
            <tr>
              <th scope="row" class="compare-label-col">Lot area</th>
              <td v-for="l in rows" :key="l.listing_uuid" class="tabular">
                {{ formatArea(l.area_value, l.area_unit) }}
              </td>
            </tr>
            <tr>
              <th scope="row" class="compare-label-col">Land type</th>
              <td v-for="l in rows" :key="l.listing_uuid">
                {{ catalog.landTypeName(l.land_type_uuid) }}
              </td>
            </tr>
            <tr>
              <th scope="row" class="compare-label-col">Barangay</th>
              <td v-for="l in rows" :key="l.listing_uuid">
                {{ catalog.barangayName(l.barangay_uuid) }}, Baybay City
              </td>
            </tr>
            <tr>
              <th scope="row" class="compare-label-col">Verification</th>
              <td v-for="l in rows" :key="l.listing_uuid">
                <span class="badge" :class="l.verification_status === 'verified' ? 'badge-verified' : 'badge-neutral'">
                  <AppIcon :name="l.verification_status === 'verified' ? 'shield-check' : 'clock'" :size="12" />
                  {{ l.verification_status === 'verified' ? 'Verified' : 'Not yet verified' }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </main>
</template>
