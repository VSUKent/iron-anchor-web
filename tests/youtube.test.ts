import { describe, expect, it } from 'vitest'
import {
  buildYouTubeEmbedUrl,
  buildYouTubeThumbnailUrl,
  buildYouTubeWatchUrl,
} from '../utils/youtube'

describe('youtube helper', () => {
  it('builds a privacy-enhanced embed URL without autoplay by default', () => {
    expect(buildYouTubeEmbedUrl('j2aEtkL8ri4')).toBe(
      'https://www.youtube-nocookie.com/embed/j2aEtkL8ri4?rel=0&playsinline=1',
    )
  })

  it('adds autoplay=1 when requested for click-to-play embeds', () => {
    expect(buildYouTubeEmbedUrl('j2aEtkL8ri4', { autoplay: true })).toBe(
      'https://www.youtube-nocookie.com/embed/j2aEtkL8ri4?rel=0&playsinline=1&autoplay=1',
    )
  })

  it('builds watch and thumbnail URLs cleanly', () => {
    expect(buildYouTubeWatchUrl('j2aEtkL8ri4')).toBe(
      'https://www.youtube.com/watch?v=j2aEtkL8ri4',
    )
    expect(buildYouTubeThumbnailUrl('j2aEtkL8ri4')).toBe(
      'https://i.ytimg.com/vi/j2aEtkL8ri4/maxresdefault.jpg',
    )
    expect(buildYouTubeThumbnailUrl('j2aEtkL8ri4', 'hqdefault')).toBe(
      'https://i.ytimg.com/vi/j2aEtkL8ri4/hqdefault.jpg',
    )
  })
})
