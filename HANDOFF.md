# Iron Anchor Web Handoff

Status: Planning artifact  
Date: 2026-12-09

## Implementation baseline

The Nuxt 3 application contains the Landsome regulatory pages and a server API proxy. The marketplace product UI and Android-equivalent marketplace flows are not implemented.

## Contract locations

- Runtime configuration: `nuxt.config.ts`
- API proxy: `server/api/[...path].ts`
- Proxy response-key helper: `server/utils/proxy-key.ts`
- Cookie consent: `composables/useCookieConsent.ts`
- Design tokens: `assets/css/tokens.css`
- Shared styles: `assets/css/main.css`
- Regulatory pages: `pages/privacy.vue`, `pages/terms.vue`, `pages/cookies.vue`, `pages/data-deletion.vue`

## Runtime and security behavior

- The proxy allowlist rejects any route not explicitly registered.
- Browser `Origin` is removed before forwarding.
- Caller-supplied proxy credentials are not forwarded.
- The proxy adds `X-Code-Name-Web-Proxy-Key`.
- The API response must contain the matching `X-Code-Name-Api-Proxy-Key`.
- Missing API base or required Vercel proxy configuration produces `IA-502`.
- Cookie consent is local browser state and the page does not imply a vendor integration that is not implemented.

## Environment

- `CODE_NAME_API_BASE`
- `CODE_NAME_WEB_PROXY_KEY`
- `CODE_NAME_API_PROXY_KEY`
- `VERCEL_ENV`

`VERCEL_ENV` is consumed by runtime configuration but is absent from `.env.example`.

## Existing tests

- `tests/proxy-key.test.ts`
- `tests/cookie-consent.test.ts`

Run:

```powershell
yarn test
yarn typecheck
yarn build
```

## Drift and missing work

- The web UI is not a marketplace implementation and does not exercise listing/search/authentication flows.
- The design system is a web draft and is not automatically a complete Android design specification.
- Google Sign-In is described only in older requirements and is not active.
- `CODE_NAME_API_BASE` must point to the API without a preexisting `/api` assumption; the proxy normalizes the suffix.
- Nuxt is configured with the Vercel preset, but repository tests do not prove deployed Vercel hosting or Supabase operational behavior.
- No web integration tests cover the proxy route or live API.

## Android milestone use

Android work must preserve the API contract rather than copy web proxy assumptions. Native clients should call the API directly with bearer authentication and no browser `Origin` dependency. The web design tokens may inform Android palette work only after the Android milestone approves a platform-specific mapping.

