import { describe, expect, it } from 'vitest'
import { buildListingQuery, formatArea, formatPrice, MAX_COMPARE, osmEmbedUrl, parseCompareIds, photoUrl, priceRangeError, unwrap } from '../utils/listings'

describe('listing helpers', () => {
  it('formats prices and rent periods', () => {
    expect(formatPrice(1500000, 'sale')).toBe('₱1,500,000')
    expect(formatPrice(5000, 'rent', 'month')).toBe('₱5,000 / month')
    expect(formatPrice(null)).toBe('Price on request')
  })
  it('formats area with a default unit', () => {
    expect(formatArea(1200, 'sqm')).toBe('1,200 sqm')
    expect(formatArea('x')).toBe('Area not stated')
  })
  it('builds a public photo URL', () => {
    expect(photoUrl('https://x.supabase.co/', '/a/b.jpg')).toBe('https://x.supabase.co/storage/v1/object/public/listing-photos/a/b.jpg')
    expect(photoUrl('https://x.supabase.co', '')).toBe('')
  })
  it('builds paged queries and drops empty filters', () => {
    expect(buildListingQuery({ q: ' farm ', barangay_uuid: '' }, 3)).toEqual({ limit: 12, offset: 24, q: 'farm' })
  })
  it('validates the price range', () => {
    expect(priceRangeError('10', '5')).not.toBe('')
    expect(priceRangeError('5', '10')).toBe('')
  })
  it('limits and dedupes compare ids', () => {
    const ids = parseCompareIds('aaaaaaaa,aaaaaaaa,bbbbbbbb,cccccccc,dddddddd,eeeeeeee,bad!')
    expect(ids).toHaveLength(MAX_COMPARE)
    expect(new Set(ids).size).toBe(ids.length)
  })
  it('only builds a map for real coordinates', () => {
    expect(osmEmbedUrl(null, 1)).toBe('')
    expect(osmEmbedUrl(10.68, 124.8)).toContain('marker=10.68,124.8')
  })
  it('unwraps the envelope and rejects upstream errors', () => {
    expect(unwrap({ data: [1], feedback: { opCode: 'IA-000', message: 'ok' } })).toEqual([1])
    expect(() => unwrap({ data: null, feedback: { opCode: 'IA-502', message: 'Back-end unavailable.' } })).toThrow('Back-end unavailable.')
  })
})
