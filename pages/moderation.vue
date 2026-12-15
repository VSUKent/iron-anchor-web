<script setup lang="ts">
const SUPABASE_URL = 'https://shratujcskhkkxjtskrh.supabase.co'
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_y4MYLE1R3-jewaZUvY1ADg_GtHnLpQk'
const SESSION_KEY = 'landsome_moderation_session_v1'

interface ModerationSession {
  accessToken: string
  refreshToken: string
  userId: string
  email: string
  roles: string[]
}

interface ListingDocumentRow {
  listing_document_uuid: string
  listing_uuid: string
  document_type: string
  storage_path: string
  created_at: string
}

interface VerificationRow {
  listing_verification_uuid: string
  listing_uuid: string
  status: string
  reviewed_by_uuid: string | null
  reviewed_at: string | null
  moderator_note: string | null
  updated_at: string
}

interface ListingItem {
  listing_uuid: string
  owner_uuid: string
  title: string
  transaction_type: string
  price: number
  area_value: number
  area_unit: string
  status: string
  barangay_uuid: string | null
  created_at: string
  verification: VerificationRow | null
  documents: ListingDocumentRow[]
}

interface ReportItem {
  listing_report_uuid: string
  listing_uuid: string
  reporter_uuid: string
  reason: string
  description: string | null
  status: string
  resolution_note: string | null
  created_at: string
}

interface TeamUserRow {
  user_uuid: string
  email: string
  display_name: string
  roles: string[]
  created_at: string
}

const session = ref<ModerationSession | null>(null)
const authMode = ref<'otp' | 'password'>('otp')
const email = ref('')
const password = ref('')
const otpCode = ref('')
const otpSent = ref(false)
const authBusy = ref(false)
const authError = ref('')
const authInfo = ref('')

const activeTab = ref<'verifications' | 'reports' | 'roles'>('verifications')
const verificationFilter = ref<'all' | 'pending' | 'unverified' | 'verified' | 'rejected'>('pending')
const reportFilter = ref<'open' | 'all'>('open')
const isLoading = ref(false)
const actionBusyId = ref('')
const feedbackMsg = ref('')
const errorMsg = ref('')

const listings = ref<ListingItem[]>([])
const barangayMap = ref<Record<string, string>>({})
const reports = ref<ReportItem[]>([])
const teamUsers = ref<TeamUserRow[]>([])
const noteDrafts = ref<Record<string, string>>({})
const reportNoteDrafts = ref<Record<string, string>>({})

interface DocumentPreviewState {
  listingTitle: string
  documentType: string
  storagePath: string
  url: string
  isPdf: boolean
  isLoading: boolean
  error: string
}
const previewDoc = ref<DocumentPreviewState | null>(null)

const isModerator = computed(() => {
  const roles = session.value?.roles ?? []
  return roles.includes('moderator') || roles.includes('administrator') || roles.includes('system_administrator')
})

const isSysAdmin = computed(() => (session.value?.roles ?? []).includes('system_administrator'))

const filteredListings = computed(() => {
  if (verificationFilter.value === 'all') return listings.value
  return listings.value.filter((item) => (item.verification?.status ?? 'unverified') === verificationFilter.value)
})

const filteredReports = computed(() => {
  if (reportFilter.value === 'all') return reports.value
  return reports.value.filter((r) => r.status === 'open' || r.status === 'reviewing')
})

const pendingCount = computed(() =>
  listings.value.filter((item) => (item.verification?.status ?? 'unverified') === 'pending').length,
)

const openReportsCount = computed(() =>
  reports.value.filter((r) => r.status === 'open' || r.status === 'reviewing').length,
)

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return {
    apikey: SUPABASE_PUBLISHABLE_KEY,
    Authorization: `Bearer ${session.value?.accessToken ?? ''}`,
    Accept: 'application/json',
    ...extra,
  }
}

async function fetchRoles(accessToken: string, userId: string): Promise<string[]> {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/user_roles?select=role&user_uuid=eq.${encodeURIComponent(userId)}&archived_at=is.null`,
    {
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
    },
  )
  if (!res.ok) return []
  const rows = (await res.json()) as Array<{ role: string }>
  return rows.map((r) => r.role)
}

async function establishSession(payload: Record<string, any>) {
  const accessToken = String(payload.access_token || '')
  const refreshToken = String(payload.refresh_token || '')
  const userObj = payload.user || {}
  const userId = String(userObj.id || '')
  const userEmail = String(userObj.email || email.value.trim())
  if (!accessToken || !userId) {
    throw new Error('Authentication did not return a valid session.')
  }
  const roles = await fetchRoles(accessToken, userId)
  const next: ModerationSession = { accessToken, refreshToken, userId, email: userEmail, roles }
  session.value = next
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(next))
  } catch {
    // ignore storage errors
  }
  if (roles.some((r) => ['moderator', 'administrator', 'system_administrator'].includes(r))) {
    await refreshDashboard()
  }
}

async function sendOtp() {
  authError.value = ''
  authInfo.value = ''
  const target = email.value.trim()
  if (!target.includes('@')) {
    authError.value = 'Enter your registered moderator email address.'
    return
  }
  authBusy.value = true
  try {
    const redirectTo = `${window.location.origin}/moderation`
    const res = await fetch(`${SUPABASE_URL}/auth/v1/otp?redirect_to=${encodeURIComponent(redirectTo)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify({ email: target, create_user: false }),
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      authError.value = body.msg || body.error_description || body.message || 'Could not send sign-in link.'
    } else {
      otpSent.value = true
      authInfo.value = `We sent a sign-in link to ${target}. Open the email and click "Sign in" to enter the Moderation Console automatically.`
    }
  } catch {
    authError.value = 'Network error while requesting sign-in link.'
  } finally {
    authBusy.value = false
  }
}

async function verifyOtp() {
  authError.value = ''
  authInfo.value = ''
  const target = email.value.trim()
  const code = otpCode.value.trim()
  if (!code || code.length < 6) {
    authError.value = 'Enter the 6-digit code from your email.'
    return
  }
  authBusy.value = true
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify({ email: target, token: code, type: 'email' }),
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      authError.value = body.msg || body.error_description || body.message || 'Invalid or expired login code.'
    } else {
      await establishSession(body)
    }
  } catch (err) {
    authError.value = err instanceof Error ? err.message : 'Network error verifying code.'
  } finally {
    authBusy.value = false
  }
}

async function signInWithPassword() {
  authError.value = ''
  authInfo.value = ''
  authBusy.value = true
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify({ email: email.value.trim(), password: password.value }),
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      authError.value = body.msg || body.error_description || body.message || 'Invalid email or password.'
    } else {
      await establishSession(body)
    }
  } catch (err) {
    authError.value = err instanceof Error ? err.message : 'Network error signing in.'
  } finally {
    authBusy.value = false
  }
}

function signOut() {
  session.value = null
  listings.value = []
  reports.value = []
  teamUsers.value = []
  otpSent.value = false
  otpCode.value = ''
  password.value = ''
  try {
    sessionStorage.removeItem(SESSION_KEY)
  } catch {
    // ignore
  }
}

async function refreshDashboard() {
  if (!session.value || !isModerator.value) return
  isLoading.value = true
  errorMsg.value = ''
  try {
    const [listingsRes, verRes, docsRes, brgyRes, reportsRes] = await Promise.all([
      fetch(
        `${SUPABASE_URL}/rest/v1/listings?select=listing_uuid,owner_uuid,title,transaction_type,price,area_value,area_unit,status,barangay_uuid,created_at&archived_at=is.null&order=created_at.desc&limit=100`,
        { headers: authHeaders() },
      ),
      fetch(
        `${SUPABASE_URL}/rest/v1/listing_verifications?select=listing_verification_uuid,listing_uuid,status,reviewed_by_uuid,reviewed_at,moderator_note,updated_at&archived_at=is.null&limit=200`,
        { headers: authHeaders() },
      ),
      fetch(
        `${SUPABASE_URL}/rest/v1/listing_documents?select=listing_document_uuid,listing_uuid,document_type,storage_path,created_at&archived_at=is.null&order=created_at.desc&limit=300`,
        { headers: authHeaders() },
      ),
      fetch(`${SUPABASE_URL}/rest/v1/barangays?select=barangay_uuid,name&limit=150`, { headers: authHeaders() }),
      fetch(
        `${SUPABASE_URL}/rest/v1/listing_reports?select=listing_report_uuid,listing_uuid,reporter_uuid,reason,description,status,resolution_note,created_at&archived_at=is.null&order=created_at.desc&limit=100`,
        { headers: authHeaders() },
      ),
    ])

    if (listingsRes.status === 401) {
      signOut()
      authError.value = 'Your session expired. Please sign in again.'
      return
    }

    const rawListings = listingsRes.ok ? ((await listingsRes.json()) as any[]) : []
    const rawVers = verRes.ok ? ((await verRes.json()) as VerificationRow[]) : []
    const rawDocs = docsRes.ok ? ((await docsRes.json()) as ListingDocumentRow[]) : []
    const rawBrgys = brgyRes.ok ? ((await brgyRes.json()) as Array<{ barangay_uuid: string; name: string }>) : []
    const rawReports = reportsRes.ok ? ((await reportsRes.json()) as ReportItem[]) : []

    const bMap: Record<string, string> = {}
    for (const b of rawBrgys) bMap[b.barangay_uuid] = b.name
    barangayMap.value = bMap

    const verByListing: Record<string, VerificationRow> = {}
    for (const v of rawVers) verByListing[v.listing_uuid] = v

    const docsByListing: Record<string, ListingDocumentRow[]> = {}
    for (const d of rawDocs) {
      if (!docsByListing[d.listing_uuid]) docsByListing[d.listing_uuid] = []
      docsByListing[d.listing_uuid].push(d)
    }

    listings.value = rawListings.map((row) => ({
      ...row,
      verification: verByListing[row.listing_uuid] ?? null,
      documents: docsByListing[row.listing_uuid] ?? [],
    }))
    reports.value = rawReports

    if (isSysAdmin.value) {
      const usersRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/list_platform_users_with_roles`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: '{}',
      })
      if (usersRes.ok) {
        teamUsers.value = (await usersRes.json()) as TeamUserRow[]
      }
    }
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : 'Failed to load moderation data.'
  } finally {
    isLoading.value = false
  }
}

async function openSignedDocument(doc: ListingDocumentRow, listingTitle: string) {
  errorMsg.value = ''
  const isPdf = doc.storage_path.toLowerCase().endsWith('.pdf')
  previewDoc.value = {
    listingTitle,
    documentType: doc.document_type,
    storagePath: doc.storage_path,
    url: '',
    isPdf,
    isLoading: true,
    error: '',
  }
  try {
    const encodedPath = doc.storage_path
      .split('/')
      .map((part) => encodeURIComponent(part))
      .join('/')
    const res = await fetch(`${SUPABASE_URL}/storage/v1/object/sign/listing-documents/${encodedPath}`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ expiresIn: 300 }),
    })
    const body = await res.json().catch(() => ({}))
    const rawSigned = String(body.signedURL || body.signedUrl || '')
    if (!res.ok || !rawSigned) {
      const msg = body.message || body.error || 'Could not generate a signed document URL.'
      if (previewDoc.value) {
        previewDoc.value = { ...previewDoc.value, isLoading: false, error: msg }
      }
      errorMsg.value = msg
      return
    }
    const url = rawSigned.startsWith('http')
      ? rawSigned
      : `${SUPABASE_URL}/storage/v1${rawSigned.startsWith('/') ? '' : '/'}${rawSigned}`
    if (previewDoc.value) {
      previewDoc.value = { ...previewDoc.value, url, isLoading: false, error: '' }
    }
  } catch {
    const msg = 'Network error opening private document.'
    if (previewDoc.value) {
      previewDoc.value = { ...previewDoc.value, isLoading: false, error: msg }
    }
    errorMsg.value = msg
  }
}

function closeDocumentPreview() {
  previewDoc.value = null
}

function onPreviewImageError() {
  if (previewDoc.value) {
    previewDoc.value = {
      ...previewDoc.value,
      error: 'Could not render preview inline. Use "Open in new tab" above to view or download the file.',
    }
  }
}

async function updateVerification(item: ListingItem, nextStatus: 'verified' | 'rejected' | 'unverified') {
  if (!session.value) return
  if (nextStatus === 'verified' && item.documents.length === 0) {
    errorMsg.value = 'Cannot mark Verified without at least one uploaded supporting document.'
    return
  }
  actionBusyId.value = item.listing_uuid
  errorMsg.value = ''
  feedbackMsg.value = ''
  const nowIso = new Date().toISOString()
  const note = (noteDrafts.value[item.listing_uuid] ?? item.verification?.moderator_note ?? '').trim() || null
  const isReviewed = nextStatus === 'verified' || nextStatus === 'rejected'

  try {
    const payload = {
      status: nextStatus,
      reviewed_by_uuid: isReviewed ? session.value.userId : null,
      reviewed_at: isReviewed ? nowIso : null,
      moderator_note: note,
      updated_at: nowIso,
    }
    let res: Response
    if (item.verification) {
      res = await fetch(
        `${SUPABASE_URL}/rest/v1/listing_verifications?listing_verification_uuid=eq.${encodeURIComponent(item.verification.listing_verification_uuid)}`,
        {
          method: 'PATCH',
          headers: authHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
          body: JSON.stringify(payload),
        },
      )
    } else {
      res = await fetch(`${SUPABASE_URL}/rest/v1/listing_verifications`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
        body: JSON.stringify({ ...payload, listing_uuid: item.listing_uuid }),
      })
    }
    if (!res.ok) {
      const errBody = await res.text()
      errorMsg.value = `Verification update failed: ${errBody}`
      return
    }

    const actionName = nextStatus === 'verified' ? 'verify' : nextStatus === 'rejected' ? 'reject' : 'unverify'
    await fetch(`${SUPABASE_URL}/rest/v1/moderation_actions`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
      body: JSON.stringify({
        listing_uuid: item.listing_uuid,
        moderator_uuid: session.value.userId,
        action: actionName,
        note,
      }),
    })

    feedbackMsg.value = `Updated "${item.title}" verification to ${nextStatus}.`
    await refreshDashboard()
  } finally {
    actionBusyId.value = ''
  }
}

async function updateListingVisibility(item: ListingItem, nextStatus: 'active' | 'hidden' | 'removed') {
  if (!session.value) return
  actionBusyId.value = item.listing_uuid
  errorMsg.value = ''
  feedbackMsg.value = ''
  const nowIso = new Date().toISOString()
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/listings?listing_uuid=eq.${encodeURIComponent(item.listing_uuid)}`,
      {
        method: 'PATCH',
        headers: authHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
        body: JSON.stringify({ status: nextStatus, updated_at: nowIso }),
      },
    )
    if (!res.ok) {
      errorMsg.value = `Could not update listing visibility (${res.status}).`
      return
    }
    const actionName = nextStatus === 'active' ? 'restore' : nextStatus === 'hidden' ? 'hide' : 'remove'
    await fetch(`${SUPABASE_URL}/rest/v1/moderation_actions`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
      body: JSON.stringify({
        listing_uuid: item.listing_uuid,
        moderator_uuid: session.value.userId,
        action: actionName,
        note: noteDrafts.value[item.listing_uuid]?.trim() || null,
      }),
    })
    feedbackMsg.value = `Listing "${item.title}" set to ${nextStatus}.`
    await refreshDashboard()
  } finally {
    actionBusyId.value = ''
  }
}

async function updateReport(report: ReportItem, nextStatus: 'reviewing' | 'resolved' | 'dismissed') {
  if (!session.value) return
  actionBusyId.value = report.listing_report_uuid
  errorMsg.value = ''
  feedbackMsg.value = ''
  const nowIso = new Date().toISOString()
  const note = (reportNoteDrafts.value[report.listing_report_uuid] ?? report.resolution_note ?? '').trim() || null
  const isClosed = nextStatus === 'resolved' || nextStatus === 'dismissed'
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/listing_reports?listing_report_uuid=eq.${encodeURIComponent(report.listing_report_uuid)}`,
      {
        method: 'PATCH',
        headers: authHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
        body: JSON.stringify({
          status: nextStatus,
          reviewed_by_uuid: isClosed ? session.value.userId : null,
          reviewed_at: isClosed ? nowIso : null,
          resolution_note: note,
          updated_at: nowIso,
        }),
      },
    )
    if (!res.ok) {
      errorMsg.value = `Report update failed (${res.status}).`
      return
    }
    if (isClosed) {
      await fetch(`${SUPABASE_URL}/rest/v1/moderation_actions`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
        body: JSON.stringify({
          listing_uuid: report.listing_uuid,
          listing_report_uuid: report.listing_report_uuid,
          moderator_uuid: session.value.userId,
          action: nextStatus === 'resolved' ? 'resolve_report' : 'dismiss_report',
          note,
        }),
      })
    }
    feedbackMsg.value = `Report marked ${nextStatus}.`
    await refreshDashboard()
  } finally {
    actionBusyId.value = ''
  }
}

async function toggleRole(userRow: TeamUserRow, roleName: 'moderator' | 'administrator') {
  if (!session.value || !isSysAdmin.value) return
  actionBusyId.value = `${userRow.user_uuid}:${roleName}`
  errorMsg.value = ''
  feedbackMsg.value = ''
  const hasRole = userRow.roles.includes(roleName)
  const nowIso = new Date().toISOString()
  try {
    let res: Response
    if (hasRole) {
      res = await fetch(
        `${SUPABASE_URL}/rest/v1/user_roles?user_uuid=eq.${encodeURIComponent(userRow.user_uuid)}&role=eq.${roleName}&archived_at=is.null`,
        {
          method: 'PATCH',
          headers: authHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
          body: JSON.stringify({ archived_at: nowIso, updated_at: nowIso }),
        },
      )
    } else {
      res = await fetch(`${SUPABASE_URL}/rest/v1/user_roles`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
        body: JSON.stringify({ user_uuid: userRow.user_uuid, role: roleName }),
      })
    }
    if (!res.ok) {
      errorMsg.value = `Could not update role (${res.status}).`
      return
    }
    feedbackMsg.value = `${hasRole ? 'Revoked' : 'Granted'} ${roleName} for ${userRow.email}.`
    await refreshDashboard()
  } finally {
    actionBusyId.value = ''
  }
}

function formatPeso(amount: number): string {
  return `₱${Number(amount || 0).toLocaleString('en-PH')}`
}

function listingTitleById(id: string): string {
  return listings.value.find((l) => l.listing_uuid === id)?.title ?? id.slice(0, 8)
}

onMounted(async () => {
  // 1. Check if returning from a Supabase Magic Sign-In Link (#access_token=...)
  const hashStr = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : ''
  const hashParams = new URLSearchParams(hashStr)
  const queryParams = new URLSearchParams(window.location.search)
  const linkError = hashParams.get('error_description') || queryParams.get('error_description') || ''
  const linkToken = hashParams.get('access_token') || queryParams.get('access_token') || ''
  const linkRefresh = hashParams.get('refresh_token') || queryParams.get('refresh_token') || ''

  if (linkError) {
    authError.value = linkError
    window.history.replaceState(null, '', window.location.pathname)
    return
  }

  if (linkToken) {
    authBusy.value = true
    try {
      const userRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${linkToken}`,
          Accept: 'application/json',
        },
      })
      const userObj = await userRes.json().catch(() => ({}))
      if (!userRes.ok || !userObj?.id) {
        authError.value = 'This sign-in link expired or is invalid. Request a fresh link below.'
      } else {
        await establishSession({
          access_token: linkToken,
          refresh_token: linkRefresh,
          user: userObj,
        })
      }
    } catch {
      authError.value = 'Network error completing sign-in link.'
    } finally {
      window.history.replaceState(null, '', window.location.pathname)
      authBusy.value = false
    }
    return
  }

  // 2. Otherwise restore existing browser session if present
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as ModerationSession
      if (parsed?.accessToken && parsed?.userId) {
        parsed.roles = await fetchRoles(parsed.accessToken, parsed.userId)
        session.value = parsed
        if (parsed.roles.some((r) => ['moderator', 'administrator', 'system_administrator'].includes(r))) {
          await refreshDashboard()
        }
      }
    }
  } catch {
    // ignore corrupt stored session
  }
})
</script>

<template>
  <section class="container legal" style="max-width: 68rem;">
    <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap;">
      <div>
        <h1>Landsome Moderation Console</h1>
        <p class="lead">Review land title documents, award Verified badges, resolve fraud reports, and manage team roles.</p>
      </div>
      <div v-if="session" style="display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap;">
        <span class="small">{{ session.email }} ({{ session.roles.join(', ') || 'no role' }})</span>
        <button type="button" class="button" @click="refreshDashboard" :disabled="isLoading">Refresh</button>
        <button type="button" @click="signOut">Sign out</button>
      </div>
    </div>

    <!-- Sign-in card -->
    <div v-if="!session" class="card" style="max-width: 30rem; margin-top: 1.5rem;">
      <div style="display: flex; gap: 0.5rem; margin-bottom: 1rem;">
        <button type="button" :style="authMode === 'otp' ? 'font-weight: 700;' : 'opacity: 0.7;'" @click="authMode = 'otp'">
          Magic Link (Works with Google accounts)
        </button>
        <button type="button" :style="authMode === 'password' ? 'font-weight: 700;' : 'opacity: 0.7;'" @click="authMode = 'password'">
          Password
        </button>
      </div>

      <p v-if="authError" style="color: var(--color-danger); margin-bottom: 0.75rem;">{{ authError }}</p>
      <p v-if="authInfo" class="legal-note" style="margin-bottom: 0.75rem;">{{ authInfo }}</p>

      <form v-if="authMode === 'otp'" @submit.prevent="otpCode.trim().length >= 6 ? verifyOtp() : sendOtp()" style="display: grid; gap: 0.85rem;">
        <label style="display: grid; gap: 0.35rem;">
          <span>Moderator email</span>
          <input v-model="email" type="email" required placeholder="name@gmail.com" style="padding: 0.65rem 0.85rem; border: 1px solid var(--color-line); border-radius: var(--radius-sm);" />
        </label>
        <button v-if="!otpSent" type="submit" :disabled="authBusy">
          {{ authBusy ? 'Sending sign-in link...' : 'Send magic sign-in link' }}
        </button>
        <template v-else>
          <button type="button" @click="sendOtp" :disabled="authBusy">Resend sign-in link</button>
          <details style="margin-top: 0.25rem;">
            <summary class="small" style="cursor: pointer;">Have a 6-digit code instead?</summary>
            <div style="display: grid; gap: 0.6rem; margin-top: 0.6rem;">
              <input v-model="otpCode" type="text" inputmode="numeric" maxlength="8" placeholder="123456" style="padding: 0.65rem 0.85rem; border: 1px solid var(--color-line); border-radius: var(--radius-sm);" />
              <button type="submit" :disabled="authBusy || otpCode.trim().length < 6">
                {{ authBusy ? 'Verifying...' : 'Verify code & sign in' }}
              </button>
            </div>
          </details>
        </template>
      </form>

      <form v-else @submit.prevent="signInWithPassword()" style="display: grid; gap: 0.85rem;">
        <label style="display: grid; gap: 0.35rem;">
          <span>Moderator email</span>
          <input v-model="email" type="email" required placeholder="name@gmail.com" style="padding: 0.65rem 0.85rem; border: 1px solid var(--color-line); border-radius: var(--radius-sm);" />
        </label>
        <label style="display: grid; gap: 0.35rem;">
          <span>Password</span>
          <input v-model="password" type="password" required minlength="6" style="padding: 0.65rem 0.85rem; border: 1px solid var(--color-line); border-radius: var(--radius-sm);" />
        </label>
        <button type="submit" :disabled="authBusy">
          {{ authBusy ? 'Signing in...' : 'Sign in' }}
        </button>
      </form>
    </div>

    <!-- Authenticated but not a moderator -->
    <div v-else-if="!isModerator" class="card" style="margin-top: 1.5rem;">
      <h2>Moderator access required</h2>
      <p>Your account (<strong>{{ session.email }}</strong>) does not have a <code>moderator</code> or <code>administrator</code> role in <code>public.user_roles</code>.</p>
      <p class="small">Ask the Landsome system administrator to grant your account moderator access from the Team Roles tab.</p>
    </div>

    <!-- Moderator Dashboard -->
    <div v-else style="margin-top: 1.5rem; display: grid; gap: 1.25rem;">
      <p v-if="feedbackMsg" class="legal-note">{{ feedbackMsg }}</p>
      <p v-if="errorMsg" style="color: var(--color-danger);">{{ errorMsg }}</p>

      <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
        <button type="button" :style="activeTab === 'verifications' ? 'font-weight: 700;' : 'opacity: 0.7;'" @click="activeTab = 'verifications'">
          Verification Queue ({{ pendingCount }} pending)
        </button>
        <button type="button" :style="activeTab === 'reports' ? 'font-weight: 700;' : 'opacity: 0.7;'" @click="activeTab = 'reports'">
          Fraud Reports ({{ openReportsCount }} open)
        </button>
        <button v-if="isSysAdmin" type="button" :style="activeTab === 'roles' ? 'font-weight: 700;' : 'opacity: 0.7;'" @click="activeTab = 'roles'">
          Team Roles ({{ teamUsers.length }})
        </button>
      </div>

      <!-- TAB 1: VERIFICATIONS -->
      <div v-if="activeTab === 'verifications'" style="display: grid; gap: 1rem;">
        <div style="display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: center;">
          <span class="small">Filter:</span>
          <button
            v-for="f in (['pending', 'unverified', 'verified', 'rejected', 'all'] as const)"
            :key="f"
            type="button"
            :style="verificationFilter === f ? 'font-weight: 700;' : 'opacity: 0.7;'"
            @click="verificationFilter = f"
          >
            {{ f }}
          </button>
        </div>

        <p v-if="isLoading" class="small">Loading listings and private documents...</p>
        <p v-else-if="filteredListings.length === 0" class="card">No listings match the "{{ verificationFilter }}" filter.</p>

        <article v-for="item in filteredListings" :key="item.listing_uuid" class="card" style="display: grid; gap: 0.75rem;">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap;">
            <div>
              <h3 style="margin: 0;">{{ item.title }}</h3>
              <p class="small" style="margin: 0.25rem 0 0;">
                {{ item.barangay_uuid ? (barangayMap[item.barangay_uuid] || 'Baybay City') : 'Baybay City' }}
                · {{ item.transaction_type === 'rent' ? 'For Rent' : 'For Sale' }}
                · {{ formatPeso(item.price) }}
                · {{ item.area_value }} {{ item.area_unit }}
              </p>
            </div>
            <div style="display: flex; gap: 0.4rem; flex-wrap: wrap;">
              <span class="small" style="padding: 0.2rem 0.55rem; border: 1px solid var(--color-line); border-radius: 999px;">
                Listing: <strong>{{ item.status }}</strong>
              </span>
              <span class="small" style="padding: 0.2rem 0.55rem; border: 1px solid var(--color-line); border-radius: 999px;">
                Verification: <strong>{{ item.verification?.status ?? 'unverified' }}</strong>
              </span>
            </div>
          </div>

          <!-- Private Documents -->
          <div style="padding: 0.75rem; background: var(--color-surface-muted, #f6f4ee); border-radius: var(--radius-sm);">
            <p class="small" style="margin: 0 0 0.4rem; font-weight: 600;">
              Supporting Documents ({{ item.documents.length }})
            </p>
            <p v-if="item.documents.length === 0" class="small" style="margin: 0;">
              No title or tax declaration uploaded yet. A supporting document is required before awarding Verified status.
            </p>
            <div v-else style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
              <button
                v-for="doc in item.documents"
                :key="doc.listing_document_uuid"
                type="button"
                @click="openSignedDocument(doc, item.title)"
              >
                View {{ doc.document_type }}
              </button>
            </div>
          </div>

          <input
            v-model="noteDrafts[item.listing_uuid]"
            type="text"
            :placeholder="item.verification?.moderator_note || 'Optional moderator review note (visible to seller if rejected)...'"
            style="padding: 0.6rem 0.8rem; border: 1px solid var(--color-line); border-radius: var(--radius-sm);"
          />

          <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
            <button
              type="button"
              :disabled="actionBusyId === item.listing_uuid || item.documents.length === 0"
              @click="updateVerification(item, 'verified')"
            >
              Approve &amp; Verify
            </button>
            <button
              type="button"
              :disabled="actionBusyId === item.listing_uuid"
              @click="updateVerification(item, 'rejected')"
            >
              Reject Verification
            </button>
            <button
              v-if="item.status !== 'hidden'"
              type="button"
              :disabled="actionBusyId === item.listing_uuid"
              @click="updateListingVisibility(item, 'hidden')"
            >
              Hide Listing
            </button>
            <button
              v-else
              type="button"
              :disabled="actionBusyId === item.listing_uuid"
              @click="updateListingVisibility(item, 'active')"
            >
              Restore Listing
            </button>
          </div>
        </article>
      </div>

      <!-- TAB 2: REPORTS -->
      <div v-if="activeTab === 'reports'" style="display: grid; gap: 1rem;">
        <div style="display: flex; gap: 0.5rem;">
          <button type="button" :style="reportFilter === 'open' ? 'font-weight: 700;' : 'opacity: 0.7;'" @click="reportFilter = 'open'">
            Open / Reviewing
          </button>
          <button type="button" :style="reportFilter === 'all' ? 'font-weight: 700;' : 'opacity: 0.7;'" @click="reportFilter = 'all'">
            All Reports
          </button>
        </div>

        <p v-if="filteredReports.length === 0" class="card">No fraud reports in this queue.</p>

        <article v-for="rep in filteredReports" :key="rep.listing_report_uuid" class="card" style="display: grid; gap: 0.65rem;">
          <div style="display: flex; justify-content: space-between; gap: 1rem; flex-wrap: wrap;">
            <div>
              <h3 style="margin: 0;">{{ rep.reason }}</h3>
              <p class="small" style="margin: 0.2rem 0 0;">Listing: {{ listingTitleById(rep.listing_uuid) }}</p>
            </div>
            <span class="small">Status: <strong>{{ rep.status }}</strong></span>
          </div>
          <p v-if="rep.description" style="margin: 0;">{{ rep.description }}</p>
          <input
            v-model="reportNoteDrafts[rep.listing_report_uuid]"
            type="text"
            :placeholder="rep.resolution_note || 'Resolution note...'"
            style="padding: 0.6rem 0.8rem; border: 1px solid var(--color-line); border-radius: var(--radius-sm);"
          />
          <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
            <button type="button" :disabled="actionBusyId === rep.listing_report_uuid" @click="updateReport(rep, 'reviewing')">Mark Reviewing</button>
            <button type="button" :disabled="actionBusyId === rep.listing_report_uuid" @click="updateReport(rep, 'resolved')">Resolve Report</button>
            <button type="button" :disabled="actionBusyId === rep.listing_report_uuid" @click="updateReport(rep, 'dismissed')">Dismiss</button>
          </div>
        </article>
      </div>

      <!-- TAB 3: TEAM ROLES (SYSADMIN ONLY) -->
      <div v-if="activeTab === 'roles' && isSysAdmin" style="display: grid; gap: 1rem;">
        <p class="small">Grant or revoke moderator and administrator access for registered Landsome accounts.</p>
        <article v-for="u in teamUsers" :key="u.user_uuid" class="card" style="display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap;">
          <div>
            <strong>{{ u.display_name }}</strong>
            <div class="small">{{ u.email }} · Roles: {{ u.roles.length ? u.roles.join(', ') : 'standard user' }}</div>
          </div>
          <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
            <button
              type="button"
              :disabled="actionBusyId === `${u.user_uuid}:moderator`"
              @click="toggleRole(u, 'moderator')"
            >
              {{ u.roles.includes('moderator') ? 'Revoke Moderator' : 'Grant Moderator' }}
            </button>
            <button
              type="button"
              :disabled="actionBusyId === `${u.user_uuid}:administrator`"
              @click="toggleRole(u, 'administrator')"
            >
              {{ u.roles.includes('administrator') ? 'Revoke Admin' : 'Grant Admin' }}
            </button>
          </div>
        </article>
      </div>
    </div>

    <!-- Inline Supporting Document Preview Modal -->
    <div
      v-if="previewDoc"
      role="dialog"
      aria-modal="true"
      :aria-label="`Document preview: ${previewDoc.documentType}`"
      style="position: fixed; inset: 0; z-index: 1000; background: rgba(15, 23, 20, 0.72); display: flex; align-items: center; justify-content: center; padding: 1rem;"
      @click.self="closeDocumentPreview"
    >
      <div
        class="card"
        style="width: min(56rem, 100%); max-height: 90vh; overflow: auto; display: grid; gap: 0.9rem; background: var(--color-surface, #ffffff);"
      >
        <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap;">
          <div>
            <h2 style="margin: 0; font-size: 1.15rem;">{{ previewDoc.documentType }}</h2>
            <p class="small" style="margin: 0.2rem 0 0;">Listing: {{ previewDoc.listingTitle }}</p>
          </div>
          <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
            <a
              v-if="previewDoc.url"
              class="button"
              :href="previewDoc.url"
              target="_blank"
              rel="noopener noreferrer"
            >
              Open in new tab
            </a>
            <button type="button" @click="closeDocumentPreview">Close</button>
          </div>
        </div>

        <p v-if="previewDoc.isLoading" class="small" style="margin: 1rem 0;">Generating private signed preview...</p>
        <p v-else-if="previewDoc.error" style="color: var(--color-danger); margin: 0.5rem 0;">{{ previewDoc.error }}</p>

        <div
          v-if="previewDoc.url && !previewDoc.isLoading && !previewDoc.error"
          style="background: var(--color-surface-muted, #f6f4ee); border: 1px solid var(--color-line); border-radius: var(--radius-sm); padding: 0.5rem;"
        >
          <iframe
            v-if="previewDoc.isPdf"
            :src="previewDoc.url"
            :title="previewDoc.documentType"
            style="width: 100%; height: 70vh; border: 0; background: #ffffff; border-radius: var(--radius-sm);"
          />
          <img
            v-else
            :src="previewDoc.url"
            :alt="`${previewDoc.documentType} for ${previewDoc.listingTitle}`"
            style="max-width: 100%; max-height: 70vh; object-fit: contain; display: block; margin: 0 auto; border-radius: var(--radius-sm);"
            @error="onPreviewImageError"
          />
        </div>

        <p class="small" style="margin: 0;">Private signed link expires in 5 minutes.</p>
      </div>
    </div>
  </section>
</template>
