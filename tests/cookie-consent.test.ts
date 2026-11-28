import { afterEach, describe, expect, it } from 'vitest'
import { COOKIE_CONSENT_KEY, readCookieConsent, saveCookieConsent } from '../composables/useCookieConsent'

describe('cookie consent storage', () => {
  afterEach(() => localStorage.clear())

  it('uses one documented browser key and saves the necessary-only choice', () => {
    const choice = { necessary: true as const, optional: false as const, updatedAt: '2026-11-28T00:00:00.000Z' }
    saveCookieConsent(choice)
    expect(localStorage.length).toBe(1)
    expect(localStorage.getItem(COOKIE_CONSENT_KEY)).toBe(JSON.stringify(choice))
    expect(readCookieConsent()).toEqual(choice)
  })

  it('ignores malformed stored data', () => {
    localStorage.setItem(COOKIE_CONSENT_KEY, '{bad json')
    expect(readCookieConsent()).toBeNull()
  })
})
