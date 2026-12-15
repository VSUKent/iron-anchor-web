<script setup lang="ts">
import type { Listing } from '~/utils/listings'
const props = defineProps<{ listing: Listing; barangay: string; landType: string; selected: boolean; compareFull: boolean }>()
const emit = defineEmits<{ toggleCompare: [id: string] }>()
const { supabaseUrl } = useLandsomeApi()
const failed = ref(false)
const cover = computed(() => photoUrl(supabaseUrl, props.listing.photos?.[0]?.storage_path))
</script>

<template>
  <article class="listing-card">
    <NuxtLink :to="`/listings/${listing.listing_uuid}`" class="listing-link">
      <div class="listing-photo">
        <img v-if="cover && !failed" :src="cover" :alt="listing.title" loading="lazy" @error="failed = true" />
        <span v-else class="photo-empty">No photo yet</span>
        <span class="tag tag-type">{{ listing.transaction_type === 'rent' ? 'For rent' : 'For sale' }}</span>
        <span v-if="listing.verification_status === 'verified'" class="tag tag-verified">Verified</span>
      </div>
      <div class="listing-body">
        <h3>{{ listing.title }}</h3>
        <p class="listing-price">{{ formatPrice(listing.price, listing.transaction_type, listing.price_period) }}</p>
        <p class="small">{{ landType }} · {{ formatArea(listing.area_value, listing.area_unit) }}</p>
        <p class="small">{{ barangay }}, Baybay City</p>
      </div>
    </NuxtLink>
    <button
      type="button"
      class="secondary compare-toggle"
      :aria-pressed="selected"
      :disabled="!selected && compareFull"
      @click="emit('toggleCompare', listing.listing_uuid)"
    >{{ selected ? 'Remove from compare' : 'Compare' }}</button>
  </article>
</template>
