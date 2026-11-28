import { describe, expect, it } from 'vitest'
import { matchesApiProxyKey } from '../server/utils/proxy-key'

describe('API proxy response key verification', () => {
  it('rejects a missing response key', () => {
    expect(matchesApiProxyKey(null, 'api-secret')).toBe(false)
  })
  it('rejects a wrong response key', () => {
    expect(matchesApiProxyKey('wrong', 'api-secret')).toBe(false)
  })
  it('accepts the matching response key', () => {
    expect(matchesApiProxyKey('api-secret', 'api-secret')).toBe(true)
  })
  it('supports an empty local key when the backend sends the matching empty header', () => {
    expect(matchesApiProxyKey('', '')).toBe(true)
  })
})
