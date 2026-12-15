<script setup lang="ts">
import type { Listing } from '~/utils/listings'

const props = defineProps<{
  listing: Listing
  barangay: string
  landType: string
  selected: boolean
  compareFull: boolean
}>()

const emit = defineEmits<{ toggleCompare: [id: string] }>()

const { supabaseUrl } = useLandsomeApi()
const failed = ref(false)

const cover = computed(() => photoUrl(supabaseUrl, props.listing.photos?.[0]?.storage_path))
const isRent = computed(() => props.listing.transaction_type === 'rent')
const isVerified = computed(() => props.listing.verification_status === 'verified')
</script>

<template>
  <article class="listing-card" :class="{ 'is-selected': selected }">
    <NuxtLink :to="`/listings/${listing.listing_uuid}`" class="listing-card-link">
      <div class="listing-card-media">
        <img
          v-if="cover && !failed"
          :src="cover"
          :alt="listing.title"
          loading="lazy"
          @error="failed = true"
        />
        <div v-else class="listing-photo-empty">
          <AppIcon name="image" :size="24" />
          <span>No photo yet</span>
        </div>

        <div class="listing-card-badges">
          <span class="badge" :class="isRent ? 'badge-pending' : 'badge-ink'">
            {{ isRent ? 'For Rent' : 'For Sale' }}
          </span>
          <span v-if="isVerified" class="badge badge-verified">
            <AppIcon name="shield-check" :size="12" />
            Verified
          </span>
        </div>
      </div>

      <div class="listing-card-body">
        <p class="listing-card-price tabular">
          {{ formatPrice(listing.price, listing.transaction_type, listing.price_period) }}
        </p>

        <h3 class="listing-card-title">{{ listing.title }}</h3>

        <div class="listing-card-meta">
          <span class="listing-meta-item">
            <AppIcon name="layers" :size="14" />
            <span>{{ landType }}</span>
          </span>
          <span class="listing-meta-sep" aria-hidden="true">·</span>
          <span class="listing-meta-item tabular">
            <AppIcon name="maximize" :size="14" />
            <span>{{ formatArea(listing.area_value, listing.area_unit) }}</span>
          </span>
        </div>

        <p class="listing-card-location">
          <AppIcon name="map-pin" :size="14" />
          <span>{{ barangay }}, Baybay City</span>
        </p>
      </div>
    </NuxtLink>

    <div class="listing-card-footer">
      <button
        type="button"
        class="btn btn-sm btn-full"
        :class="selected ? 'btn-primary' : 'btn-secondary'"
        :aria-pressed="selected"
        :disabled="!selected && compareFull"
        @click="emit('toggleCompare', listing.listing_uuid)"
      >
        <AppIcon :name="selected ? 'check' : 'columns'" :size="14" />
        <span>{{ selected ? 'Added to compare' : compareFull ? 'Compare limit reached' : 'Compare' }}</span>
      </button>
    </div>
  </article>
</template>
