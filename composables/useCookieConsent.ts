export const COOKIE_CONSENT_KEY = 'landsome_cookie_consent'

export type CookieConsentChoice = {
  necessary: true
  optional: false
  updatedAt: string
}

/** The only persistence boundary for cookie choices. Replace its body with the
 * cookie_consent table write once the backend contract is available. */
export function saveCookieConsent(choice: CookieConsentChoice): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(choice))
  }
}

export function readCookieConsent(): CookieConsentChoice | null {
  if (typeof window === 'undefined') return null
  const stored = window.localStorage.getItem(COOKIE_CONSENT_KEY)
  if (!stored) return null
  try {
    const value: unknown = JSON.parse(stored)
    if (typeof value === 'object' && value !== null && 'necessary' in value && value.necessary === true && 'optional' in value && value.optional === false && 'updatedAt' in value && typeof value.updatedAt === 'string') {
      return value as CookieConsentChoice
    }
  } catch {
    return null
  }
  return null
}
