export type YouTubeThumbnailQuality = 'maxresdefault' | 'sddefault' | 'hqdefault'

export interface YouTubeEmbedOptions {
  autoplay?: boolean
}

export function buildYouTubeEmbedUrl(videoId: string, options: YouTubeEmbedOptions = {}): string {
  const params = new URLSearchParams({
    rel: '0',
    playsinline: '1',
  })

  if (options.autoplay) {
    params.set('autoplay', '1')
  }

  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?${params.toString()}`
}

export function buildYouTubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`
}

export function buildYouTubeThumbnailUrl(
  videoId: string,
  quality: YouTubeThumbnailQuality = 'maxresdefault',
): string {
  return `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/${quality}.jpg`
}
