export interface ApiEnvelope<T> { data: T; feedback: { opCode: string; message: string } }
export interface ListingPhoto { listing_photo_uuid: string; storage_path: string; display_order: number }
export interface Listing {
  listing_uuid: string
  barangay_uuid: string
  land_type_uuid: string
  title: string
  transaction_type: string
  price: number | string | null
  price_period?: string | null
  area_value: number | string | null
  area_unit?: string | null
  public_latitude?: number | null
  public_longitude?: number | null
  verification_status?: string
  published_at?: string | null
  photos?: ListingPhoto[]
}
export interface CatalogItem { name: string; slug?: string; barangay_uuid?: string; land_type_uuid?: string }
export interface ListingFilters {
  q?: string; barangay_uuid?: string; land_type_uuid?: string; transaction_type?: string
  min_price?: string; max_price?: string; min_area?: string; max_area?: string
}

export const PAGE_SIZE = 12
export const MAX_COMPARE = 4

export function unwrap<T>(res: ApiEnvelope<T>): T {
  if (!res || res.feedback?.opCode?.startsWith('IA-5') || res.data === undefined) {
    throw new Error(res?.feedback?.message || 'Back-end unavailable.')
  }
  return res.data
}

export function formatPrice(price: number | string | null | undefined, transaction?: string, period?: string | null): string {
  const n = Number(price)
  if (price === null || price === undefined || price === '' || !Number.isFinite(n)) return 'Price on request'
  const base = `₱${n.toLocaleString('en-PH', { maximumFractionDigits: 2 })}`
  return transaction === 'rent' && period ? `${base} / ${period}` : base
}

export function formatArea(value: number | string | null | undefined, unit?: string | null): string {
  const n = Number(value)
  if (value === null || value === undefined || value === '' || !Number.isFinite(n)) return 'Area not stated'
  return `${n.toLocaleString('en-PH', { maximumFractionDigits: 2 })} ${unit || 'sqm'}`
}

export function photoUrl(supabaseUrl: string, storagePath?: string | null): string {
  if (!storagePath) return ''
  return `${supabaseUrl.replace(/\/+$/, '')}/storage/v1/object/public/listing-photos/${storagePath.replace(/^\/+/, '')}`
}

export function buildListingQuery(filters: ListingFilters, page: number): Record<string, string | number> {
  const query: Record<string, string | number> = { limit: PAGE_SIZE, offset: Math.max(page - 1, 0) * PAGE_SIZE }
  for (const [key, value] of Object.entries(filters)) {
    const trimmed = (value ?? '').toString().trim()
    if (trimmed) query[key] = trimmed
  }
  return query
}

export function priceRangeError(min?: string, max?: string): string {
  if (min && max && Number(min) > Number(max)) return 'Minimum price cannot be higher than maximum price.'
  return ''
}

export function osmEmbedUrl(lat?: number | null, lng?: number | null): string {
  if (typeof lat !== 'number' || typeof lng !== 'number') return ''
  const d = 0.01
  return `https://www.openstreetmap.org/export/embed.html?bbox=${lng - d},${lat - d},${lng + d},${lat + d}&layer=mapnik&marker=${lat},${lng}`
}

export function parseCompareIds(raw: unknown): string[] {
  const text = Array.isArray(raw) ? raw.join(',') : String(raw ?? '')
  return [...new Set(text.split(',').map(s => s.trim()).filter(s => /^[A-Za-z0-9-]{8,}$/.test(s)))].slice(0, MAX_COMPARE)
}
