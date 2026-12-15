import { describe, expect, it } from 'vitest'
import { buildApiUrl } from '../server/utils/api-url'

describe('API proxy target URL', () => {
  it('adds /api once for a bare host (no double slash)', () => {
    expect(buildApiUrl('https://iron-anchor-api.vercel.app', 'listings').toString()).toBe('https://iron-anchor-api.vercel.app/api/listings')
    expect(buildApiUrl('https://iron-anchor-api.vercel.app/', 'listings').toString()).toBe('https://iron-anchor-api.vercel.app/api/listings')
  })
  it('does not duplicate an existing /api suffix', () => {
    expect(buildApiUrl('https://host/api', 'listings/compare').toString()).toBe('https://host/api/listings/compare')
    expect(buildApiUrl('https://host/api/', 'barangays').toString()).toBe('https://host/api/barangays')
  })
  it('encodes route segments', () => {
    expect(buildApiUrl('https://host', 'listings/a b').pathname).toBe('/api/listings/a%20b')
  })
})
