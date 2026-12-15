export interface ApiEnvelope<T> {
  data: T
  feedback: { opCode: string; message: string }
}

export interface ListingPhoto {
  listing_photo_uuid: string
  storage_path: string
  display_order: number
}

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
  public_latitude?: number | string | null
  public_longitude?: number | string | null
  verification_status?: string
  published_at?: string | null
  photos?: ListingPhoto[]
}

export interface CatalogItem {
  name: string
  slug?: string
  barangay_uuid?: string
  land_type_uuid?: string
}

export interface ListingFilters {
  q?: string
  barangay_uuid?: string
  land_type_uuid?: string
  transaction_type?: string
  min_price?: string
  max_price?: string
  min_area?: string
  max_area?: string
}

export const PAGE_SIZE = 12
export const MAX_COMPARE = 4

export function unwrap<T>(res: ApiEnvelope<T>): T {
  if (!res || res.feedback?.opCode?.startsWith('IA-5') || res.data === undefined) {
    throw new Error(res?.feedback?.message || 'Back-end unavailable.')
  }
  return res.data
}

function normalizePricePeriod(period?: string | null): string {
  const raw = (period || '').trim().toLowerCase()
  if (!raw) return ''
  if (raw === 'monthly' || raw === 'per_month') return 'month'
  if (raw === 'yearly' || raw === 'annual' || raw === 'annually' || raw === 'per_year') return 'year'
  if (raw === 'quarterly') return 'quarter'
  if (raw === 'weekly') return 'week'
  if (raw === 'daily') return 'day'
  return raw
}

export function formatPrice(
  price: number | string | null | undefined,
  transaction?: string,
  period?: string | null,
): string {
  const n = Number(price)
  if (price === null || price === undefined || price === '' || !Number.isFinite(n)) {
    return 'Price on request'
  }
  const base = `₱${n.toLocaleString('en-PH', { maximumFractionDigits: 2 })}`
  const normalizedPeriod = normalizePricePeriod(period)
  return transaction === 'rent' && normalizedPeriod ? `${base} / ${normalizedPeriod}` : base
}

export function formatAreaUnit(unit?: string | null): string {
  const raw = (unit || '').trim().toLowerCase()
  if (!raw || raw === 'square_meter' || raw === 'square_meters' || raw === 'sq_m' || raw === 'sqm') {
    return 'sqm'
  }
  if (raw === 'hectare' || raw === 'hectares' || raw === 'ha') {
    return 'ha'
  }
  return unit!.trim()
}

export function formatArea(value: number | string | null | undefined, unit?: string | null): string {
  const n = Number(value)
  if (value === null || value === undefined || value === '' || !Number.isFinite(n)) {
    return 'Area not stated'
  }
  return `${n.toLocaleString('en-PH', { maximumFractionDigits: 2 })} ${formatAreaUnit(unit)}`
}

export function photoUrl(supabaseUrl: string, storagePath?: string | null): string {
  if (!storagePath) return ''
  if (/^https?:\/\//i.test(storagePath)) return storagePath
  return `${supabaseUrl.replace(/\/+$/, '')}/storage/v1/object/public/listing-photos/${storagePath.replace(/^\/+/, '')}`
}

export function buildListingQuery(filters: ListingFilters, page: number): Record<string, string | number> {
  const query: Record<string, string | number> = {
    limit: PAGE_SIZE,
    offset: Math.max(page - 1, 0) * PAGE_SIZE,
  }
  for (const [key, value] of Object.entries(filters)) {
    const trimmed = (value ?? '').toString().trim()
    if (trimmed) query[key] = trimmed
  }
  return query
}

export function priceRangeError(min?: string, max?: string): string {
  if (min && max && Number(min) > Number(max)) {
    return 'Minimum price cannot be higher than maximum price.'
  }
  return ''
}

export function areaRangeError(min?: string, max?: string): string {
  if (min && max && Number(min) > Number(max)) {
    return 'Minimum area cannot be higher than maximum area.'
  }
  return ''
}

export function osmEmbedUrl(lat?: number | string | null, lng?: number | string | null): string {
  const latNum = typeof lat === 'number' ? lat : lat !== null && lat !== undefined && lat !== '' ? Number(lat) : Number.NaN
  const lngNum = typeof lng === 'number' ? lng : lng !== null && lng !== undefined && lng !== '' ? Number(lng) : Number.NaN
  if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) return ''
  const d = 0.01
  return `https://www.openstreetmap.org/export/embed.html?bbox=${lngNum - d},${latNum - d},${lngNum + d},${latNum + d}&layer=mapnik&marker=${latNum},${lngNum}`
}

export function parseCompareIds(raw: unknown): string[] {
  const text = Array.isArray(raw) ? raw.join(',') : String(raw ?? '')
  return [...new Set(text.split(',').map((s) => s.trim()).filter((s) => /^[A-Za-z0-9-]{8,}$/.test(s)))].slice(
    0,
    MAX_COMPARE,
  )
}
