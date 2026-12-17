<script setup lang="ts">
import { buildYouTubeEmbedUrl, buildYouTubeThumbnailUrl, buildYouTubeWatchUrl } from '~/utils/youtube'

const props = withDefaults(
  defineProps<{
    videoId: string
    title: string
    eyebrow?: string
    caption?: string
  }>(),
  {
    eyebrow: 'Platform Walkthrough',
    caption: 'Official demo · Baybay City, Leyte',
  },
)

const playing = defineModel<boolean>('playing', { default: false })
const thumbnailFallback = ref(false)

const thumbnailSrc = computed(() =>
  buildYouTubeThumbnailUrl(props.videoId, thumbnailFallback.value ? 'hqdefault' : 'maxresdefault'),
)

const embedUrl = computed(() => buildYouTubeEmbedUrl(props.videoId, { autoplay: true }))
const watchUrl = computed(() => buildYouTubeWatchUrl(props.videoId))

function startPlayback() {
  playing.value = true
}
</script>

<template>
  <section id="demo-showcase" class="video-band" aria-labelledby="demo-showcase-heading">
    <div class="container video-shell">
      <div class="video-header">
        <span class="eyebrow">{{ eyebrow }}</span>
        <h2 id="demo-showcase-heading">
          See Landsome in <span class="editorial-accent">motion</span>.
        </h2>
        <p class="small">
          Watch how buyers, renters, and landowners explore Baybay City parcels, inspect verified listings, and connect directly.
        </p>
      </div>

      <figure class="video-frame-card">
        <div class="video-stage">
          <button
            v-if="!playing"
            type="button"
            class="video-poster"
            :aria-label="`Play video: ${title}`"
            @click="startPlayback"
          >
            <img
              class="video-poster-img"
              :src="thumbnailSrc"
              :alt="title"
              width="1280"
              height="720"
              decoding="async"
              @error="thumbnailFallback = true"
            />
            <span class="video-poster-scrim" aria-hidden="true" />
            <span class="video-play-btn" aria-hidden="true">
              <AppIcon name="play" :size="24" />
            </span>
          </button>

          <iframe
            v-else
            class="video-iframe"
            :src="embedUrl"
            :title="title"
            frameborder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerpolicy="strict-origin-when-cross-origin"
            allowfullscreen
          />
        </div>

        <figcaption class="video-caption-bar">
          <div class="video-caption-meta">
            <strong class="video-caption-title">{{ title }}</strong>
            <span class="xs">{{ caption }}</span>
          </div>

          <a
            class="video-youtube-link"
            :href="watchUrl"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>Watch on YouTube</span>
            <AppIcon name="external-link" :size="14" />
          </a>
        </figcaption>
      </figure>
    </div>
  </section>
</template>
