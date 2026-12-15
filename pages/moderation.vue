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

interface DocumentPreviewState {
  listingTitle: string
  documentType: string
  storagePath: string
  url: string
  isPdf: boolean
  isLoading: boolean
  error: string
}

const session = ref<ModerationSession | null>(null)
const authMode = ref<'otp' | 'password'>('otp')
const email = ref('')
const password = ref('')
const showPassword = ref(false)
const otpCode = ref('')
const otpSent = ref(false)
const authBusy = ref(false)
const authError = ref('')
const authInfo = ref('')

const activeTab = ref<'verifications' | 'reports' | 'roles'>('verifications')
const verificationFilter = ref<'all' | 'pending' | 'unverified' | 'verified' | 'rejected'>('pending')
const searchQuery = ref('')
const selectedListingId = ref<string | null>(null)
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
const previewDoc = ref<DocumentPreviewState | null>(null)

const isModerator = computed(() => {
  const roles = session.value?.roles ?? []
  return roles.includes('moderator') || roles.includes('administrator') || roles.includes('system_administrator')
})

const isSysAdmin = computed(() => (session.value?.roles ?? []).includes('system_administrator'))

function verificationStatusOf(item: ListingItem): 'pending' | 'unverified' | 'verified' | 'rejected' {
  const raw = (item.verification?.status ?? 'unverified').toLowerCase()
  if (raw === 'pending' || raw === 'verified' || raw === 'rejected') return raw
  return 'unverified'
}

function barangayNameOf(item: ListingItem): string {
  return item.barangay_uuid ? barangayMap.value[item.barangay_uuid] || 'Baybay City' : 'Baybay City'
}

const countsByFilter = computed(() => {
  const counts = { all: listings.value.length, pending: 0, unverified: 0, verified: 0, rejected: 0 }
  for (const item of listings.value) {
    counts[verificationStatusOf(item)] += 1
  }
  return counts
})

const activeListingsCount = computed(() => listings.value.filter((l) => l.status === 'active').length)
const pendingCount = computed(() => countsByFilter.value.pending)
const verifiedCount = computed(() => countsByFilter.value.verified)
const openReportsCount = computed(() =>
  reports.value.filter((r) => r.status === 'open' || r.status === 'reviewing').length,
)

const filteredListings = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return listings.value.filter((item) => {
    const statusMatch =
      verificationFilter.value === 'all' || verificationStatusOf(item) === verificationFilter.value
    if (!statusMatch) return false
    if (!q) return true
    const brgy = barangayNameOf(item).toLowerCase()
    return item.title.toLowerCase().includes(q) || brgy.includes(q)
  })
})

const selectedListing = computed<ListingItem | null>(() => {
  if (filteredListings.value.length === 0) return null
  return (
    filteredListings.value.find((item) => item.listing_uuid === selectedListingId.value) ??
    filteredListings.value[0]
  )
})

watch(
  filteredListings,
  (list) => {
    if (list.length === 0) {
      selectedListingId.value = null
      return
    }
    if (!list.some((item) => item.listing_uuid === selectedListingId.value)) {
      selectedListingId.value = list[0].listing_uuid
    }
  },
  { immediate: true },
)

const filteredReports = computed(() => {
  if (reportFilter.value === 'all') return reports.value
  return reports.value.filter((r) => r.status === 'open' || r.status === 'reviewing')
})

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
      authInfo.value = `Sign-in link sent to ${target}. Open the email and click "Sign in" to enter the console automatically.`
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
  selectedListingId.value = null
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

function jumpToQueue(filter: 'pending' | 'verified' | 'all') {
  activeTab.value = 'verifications'
  verificationFilter.value = filter
}

function formatPeso(amount: number): string {
  const numeric = Number(amount || 0)
  return `₱${numeric.toLocaleString('en-PH', { maximumFractionDigits: 2 })}`
}

function formatArea(value: number, unit: string): string {
  const cleanUnit = (unit || '').replace(/_/g, ' ')
  const cleanNum = Number.isInteger(Number(value)) ? String(Number(value)) : String(value)
  return `${cleanNum} ${cleanUnit}`.trim()
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })
}

function formatDocLabel(type: string): string {
  return (type || 'Document')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

function badgeClassForVerification(status: string): string {
  if (status === 'verified') return 'badge-verified'
  if (status === 'pending') return 'badge-pending'
  if (status === 'rejected') return 'badge-rejected'
  return 'badge-neutral'
}

function labelForVerification(status: string): string {
  if (status === 'verified') return 'Verified'
  if (status === 'pending') return 'Pending review'
  if (status === 'rejected') return 'Rejected'
  return 'Unverified'
}

function badgeClassForReport(status: string): string {
  if (status === 'resolved') return 'badge-verified'
  if (status === 'open') return 'badge-rejected'
  if (status === 'reviewing') return 'badge-pending'
  return 'badge-neutral'
}

function listingTitleById(id: string): string {
  return listings.value.find((l) => l.listing_uuid === id)?.title ?? id.slice(0, 8)
}

function initialsFor(name: string, fallbackEmail: string): string {
  const source = (name || fallbackEmail || 'U').trim()
  return source.slice(0, 2).toUpperCase()
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && previewDoc.value) {
    closeDocumentPreview()
  }
}

onMounted(async () => {
  window.addEventListener('keydown', handleKeydown)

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

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <main class="container">
    <!-- SIGN-IN VIEW -->
    <div v-if="!session" class="auth-shell">
      <section class="auth-card">
        <div style="display: grid; gap: 0.7rem;">
          <span class="auth-status-icon brand">
            <AppIcon name="shield-check" :size="22" />
          </span>
          <div>
            <span class="eyebrow">Operations · Trust &amp; Safety</span>
            <h1 style="font-size: 1.55rem; margin-top: 0.2rem;">Moderation Console</h1>
            <p class="small" style="margin-top: 0.3rem;">
              Sign in with an authorized Landsome moderator or administrator account to verify titles and resolve reports.
            </p>
          </div>
        </div>

        <div class="segmented" role="tablist" aria-label="Sign-in method">
          <button
            type="button"
            role="tab"
            :aria-selected="authMode === 'otp'"
            :class="['segmented-btn', { active: authMode === 'otp' }]"
            @click="authMode = 'otp'"
          >
            <AppIcon name="mail" :size="15" />
            <span>Magic Link</span>
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="authMode === 'password'"
            :class="['segmented-btn', { active: authMode === 'password' }]"
            @click="authMode = 'password'"
          >
            <AppIcon name="lock" :size="15" />
            <span>Password</span>
          </button>
        </div>

        <div v-if="authError" class="alert alert-danger">
          <AppIcon class="alert-icon" name="alert-triangle" :size="17" />
          <span>{{ authError }}</span>
        </div>

        <div v-if="authInfo" class="alert alert-success">
          <AppIcon class="alert-icon" name="check-circle" :size="17" />
          <span>{{ authInfo }}</span>
        </div>

        <form
          v-if="authMode === 'otp'"
          style="display: grid; gap: 0.95rem;"
          @submit.prevent="otpCode.trim().length >= 6 ? verifyOtp() : sendOtp()"
        >
          <label class="field">
            <span class="field-label">Moderator email</span>
            <div class="input-wrap">
              <span class="input-leading"><AppIcon name="mail" :size="16" /></span>
              <input
                v-model="email"
                class="input has-leading"
                type="email"
                required
                placeholder="name@gmail.com"
                autocomplete="email"
              />
            </div>
            <span class="xs">Works with Google-linked Landsome moderator accounts.</span>
          </label>

          <button v-if="!otpSent" class="btn btn-primary btn-full" type="submit" :disabled="authBusy">
            <AppIcon v-if="authBusy" class="spin" name="refresh" :size="16" />
            <span>{{ authBusy ? 'Sending sign-in link...' : 'Send magic sign-in link' }}</span>
          </button>

          <template v-else>
            <button class="btn btn-secondary btn-full" type="button" :disabled="authBusy" @click="sendOtp">
              <AppIcon name="refresh" :size="15" />
              <span>Resend sign-in link</span>
            </button>

            <details style="padding-top: 0.25rem;">
              <summary class="small" style="cursor: pointer; font-weight: 600;">
                Have a 6-digit login code instead?
              </summary>
              <div style="display: grid; gap: 0.65rem; margin-top: 0.65rem;">
                <input
                  v-model="otpCode"
                  class="input tabular"
                  type="text"
                  inputmode="numeric"
                  maxlength="8"
                  placeholder="Enter 6-digit code"
                />
                <button class="btn btn-primary btn-full" type="submit" :disabled="authBusy || otpCode.trim().length < 6">
                  {{ authBusy ? 'Verifying...' : 'Verify code & sign in' }}
                </button>
              </div>
            </details>
          </template>
        </form>

        <form v-else style="display: grid; gap: 0.95rem;" @submit.prevent="signInWithPassword">
          <label class="field">
            <span class="field-label">Moderator email</span>
            <div class="input-wrap">
              <span class="input-leading"><AppIcon name="mail" :size="16" /></span>
              <input
                v-model="email"
                class="input has-leading"
                type="email"
                required
                placeholder="name@gmail.com"
                autocomplete="email"
              />
            </div>
          </label>

          <label class="field">
            <span class="field-label">Password</span>
            <div class="input-wrap">
              <span class="input-leading"><AppIcon name="lock" :size="16" /></span>
              <input
                v-model="password"
                class="input has-leading has-trailing"
                :type="showPassword ? 'text' : 'password'"
                required
                minlength="6"
                placeholder="Enter password"
                autocomplete="current-password"
              />
              <button
                class="input-trailing-btn"
                type="button"
                :aria-label="showPassword ? 'Hide password' : 'Show password'"
                @click="showPassword = !showPassword"
              >
                <AppIcon :name="showPassword ? 'eye-off' : 'eye'" :size="16" />
              </button>
            </div>
          </label>

          <button class="btn btn-primary btn-full" type="submit" :disabled="authBusy">
            <AppIcon v-if="authBusy" class="spin" name="refresh" :size="16" />
            <span>{{ authBusy ? 'Signing in...' : 'Sign in to console' }}</span>
          </button>
        </form>
      </section>
    </div>

    <!-- UNAUTHORIZED ROLE VIEW -->
    <div v-else-if="!isModerator" class="auth-shell">
      <section class="auth-card">
        <span class="auth-status-icon danger">
          <AppIcon name="alert-triangle" :size="22" />
        </span>
        <div>
          <h1 style="font-size: 1.45rem;">Moderator access required</h1>
          <p class="small" style="margin-top: 0.35rem;">
            Your account (<strong>{{ session.email }}</strong>) does not currently hold a <code>moderator</code> or
            <code>administrator</code> role.
          </p>
        </div>
        <div class="alert alert-neutral">
          <AppIcon class="alert-icon" name="users" :size="17" />
          <span>Ask the Landsome system administrator to grant moderator access from the Team Roles tab.</span>
        </div>
        <button class="btn btn-secondary btn-full" type="button" @click="signOut">
          <AppIcon name="log-out" :size="15" />
          <span>Sign out</span>
        </button>
      </section>
    </div>

    <!-- MODERATOR OPERATIONS WORKSPACE -->
    <section v-else class="mod-shell">
      <!-- Top Bar -->
      <div class="mod-topbar">
        <div style="display: grid; gap: 0.25rem;">
          <span class="eyebrow">Landsome Operations</span>
          <h1 style="font-size: clamp(1.55rem, 2.5vw, 2rem);">Moderation Console</h1>
          <p class="small">
            Inspect supporting land documents, award Verified badges, and manage community reports.
          </p>
        </div>

        <div class="mod-account-bar">
          <div class="mod-user-chip">
            <span style="font-weight: 600;">{{ session.email }}</span>
            <span v-for="r in session.roles" :key="r" class="badge badge-neutral">
              {{ r.replace(/_/g, ' ') }}
            </span>
          </div>
          <button
            class="btn btn-secondary btn-sm"
            type="button"
            :disabled="isLoading"
            @click="refreshDashboard"
          >
            <AppIcon :class="{ spin: isLoading }" name="refresh" :size="15" />
            <span>{{ isLoading ? 'Syncing...' : 'Refresh' }}</span>
          </button>
          <button class="btn btn-ghost btn-sm" type="button" @click="signOut">
            <AppIcon name="log-out" :size="15" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      <!-- Clickable KPI Strip -->
      <div class="mod-kpi-grid" aria-label="Moderation summary metrics">
        <button class="kpi-card" type="button" @click="jumpToQueue('pending')">
          <span class="kpi-card-top">
            <span>Pending Verification</span>
            <AppIcon name="clock" :size="15" />
          </span>
          <span :class="['kpi-value', pendingCount > 0 ? 'amber' : '']">{{ pendingCount }}</span>
          <span class="xs">Waiting for title review</span>
        </button>

        <button class="kpi-card" type="button" @click="jumpToQueue('verified')">
          <span class="kpi-card-top">
            <span>Verified Listings</span>
            <AppIcon name="shield-check" :size="15" />
          </span>
          <span class="kpi-value brand">{{ verifiedCount }}</span>
          <span class="xs">Approved with documents</span>
        </button>

        <button class="kpi-card" type="button" @click="activeTab = 'reports'; reportFilter = 'open'">
          <span class="kpi-card-top">
            <span>Open Fraud Reports</span>
            <AppIcon name="alert-triangle" :size="15" />
          </span>
          <span :class="['kpi-value', openReportsCount > 0 ? 'danger' : '']">{{ openReportsCount }}</span>
          <span class="xs">Requires triage</span>
        </button>

        <button class="kpi-card" type="button" @click="jumpToQueue('all')">
          <span class="kpi-card-top">
            <span>Active Listings</span>
            <AppIcon name="layers" :size="15" />
          </span>
          <span class="kpi-value">{{ activeListingsCount }}</span>
          <span class="xs">of {{ listings.length }} total listings</span>
        </button>
      </div>

      <!-- Feedback / Error Banners -->
      <div v-if="feedbackMsg" class="alert alert-success">
        <AppIcon class="alert-icon" name="check-circle" :size="18" />
        <span style="flex: 1;">{{ feedbackMsg }}</span>
        <button class="btn btn-ghost btn-sm" type="button" style="padding: 0.15rem 0.4rem;" @click="feedbackMsg = ''">
          <AppIcon name="x" :size="15" />
        </button>
      </div>

      <div v-if="errorMsg" class="alert alert-danger">
        <AppIcon class="alert-icon" name="alert-triangle" :size="18" />
        <span style="flex: 1;">{{ errorMsg }}</span>
        <button class="btn btn-ghost btn-sm" type="button" style="padding: 0.15rem 0.4rem;" @click="errorMsg = ''">
          <AppIcon name="x" :size="15" />
        </button>
      </div>

      <!-- Primary Underline Tabs -->
      <div class="mod-tabs" role="tablist" aria-label="Moderation sections">
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'verifications'"
          :class="['mod-tab', { active: activeTab === 'verifications' }]"
          @click="activeTab = 'verifications'"
        >
          <AppIcon name="shield-check" :size="16" />
          <span>Verification Queue</span>
          <span class="tab-count">{{ pendingCount }}</span>
        </button>

        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'reports'"
          :class="['mod-tab', { active: activeTab === 'reports' }]"
          @click="activeTab = 'reports'"
        >
          <AppIcon name="alert-triangle" :size="16" />
          <span>Fraud Reports</span>
          <span class="tab-count">{{ openReportsCount }}</span>
        </button>

        <button
          v-if="isSysAdmin"
          type="button"
          role="tab"
          :aria-selected="activeTab === 'roles'"
          :class="['mod-tab', { active: activeTab === 'roles' }]"
          @click="activeTab = 'roles'"
        >
          <AppIcon name="users" :size="16" />
          <span>Team Roles</span>
          <span class="tab-count">{{ teamUsers.length }}</span>
        </button>
      </div>

      <!-- TAB 1: MASTER-DETAIL VERIFICATION WORKSPACE -->
      <div v-if="activeTab === 'verifications'" style="display: grid; gap: 1.1rem;">
        <div class="mod-toolbar">
          <div class="filter-pills" role="group" aria-label="Filter by verification status">
            <button
              v-for="f in (['pending', 'unverified', 'verified', 'rejected', 'all'] as const)"
              :key="f"
              type="button"
              :class="['filter-pill', { active: verificationFilter === f }]"
              @click="verificationFilter = f"
            >
              <span>{{ f.charAt(0).toUpperCase() + f.slice(1) }}</span>
              <span class="filter-pill-count">{{ countsByFilter[f] }}</span>
            </button>
          </div>

          <div class="input-wrap mod-search">
            <span class="input-leading"><AppIcon name="search" :size="15" /></span>
            <input
              v-model="searchQuery"
              class="input has-leading"
              type="search"
              placeholder="Search title or barangay..."
              aria-label="Search listings"
            />
          </div>
        </div>

        <div v-if="isLoading && listings.length === 0" class="empty-state">
          <AppIcon class="spin" name="refresh" :size="22" />
          <p class="small">Loading Baybay City listings and private verification documents...</p>
        </div>

        <div v-else-if="filteredListings.length === 0" class="empty-state">
          <AppIcon name="check-circle" :size="24" style="color: var(--color-brand);" />
          <strong>No listings in this view</strong>
          <p class="small">
            There are no listings matching "{{ verificationFilter }}"{{ searchQuery.trim() ? ` for "${searchQuery.trim()}"` : '' }}.
          </p>
          <button
            v-if="verificationFilter !== 'all' || searchQuery.trim()"
            class="btn btn-secondary btn-sm"
            type="button"
            @click="verificationFilter = 'all'; searchQuery = ''"
          >
            Show all listings
          </button>
        </div>

        <div v-else class="mod-split">
          <!-- Left: Scannable Queue -->
          <div class="mod-queue" aria-label="Listings queue">
            <button
              v-for="item in filteredListings"
              :key="item.listing_uuid"
              type="button"
              :class="['queue-item', { selected: selectedListing?.listing_uuid === item.listing_uuid }]"
              @click="selectedListingId = item.listing_uuid"
            >
              <div class="queue-item-head">
                <div style="display: flex; align-items: center; gap: 0.45rem; min-width: 0;">
                  <span :class="['status-dot', verificationStatusOf(item)]" />
                  <span class="queue-item-title">{{ item.title }}</span>
                </div>
                <AppIcon name="chevron-right" :size="15" style="color: var(--color-ink-muted); flex-shrink: 0;" />
              </div>

              <div class="queue-item-meta">
                <span>{{ barangayNameOf(item) }}</span>
                <span>·</span>
                <strong class="tabular" style="color: var(--color-ink);">{{ formatPeso(item.price) }}</strong>
              </div>

              <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; margin-top: 0.15rem;">
                <span :class="['badge', badgeClassForVerification(verificationStatusOf(item))]">
                  {{ labelForVerification(verificationStatusOf(item)) }}
                </span>
                <span class="xs tabular" style="display: inline-flex; align-items: center; gap: 0.25rem;">
                  <AppIcon name="file-text" :size="13" />
                  <span>{{ item.documents.length }} {{ item.documents.length === 1 ? 'doc' : 'docs' }}</span>
                </span>
              </div>
            </button>
          </div>

          <!-- Right: Sticky 3-Step Review Inspector -->
          <article v-if="selectedListing" class="mod-inspector">
            <!-- Step 1: Overview -->
            <div class="inspector-section">
              <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 0.75rem; flex-wrap: wrap;">
                <div style="display: grid; gap: 0.3rem;">
                  <span class="inspector-step-label">1 · Property Overview</span>
                  <h2 style="font-size: 1.3rem;">{{ selectedListing.title }}</h2>
                  <span class="xs">Submitted {{ formatDate(selectedListing.created_at) }}</span>
                </div>

                <div style="display: flex; gap: 0.4rem; flex-wrap: wrap;">
                  <span :class="['badge', selectedListing.status === 'active' ? 'badge-neutral' : 'badge-rejected']">
                    {{ selectedListing.status === 'active' ? 'Visible (Active)' : `Visibility: ${selectedListing.status}` }}
                  </span>
                  <span :class="['badge', badgeClassForVerification(verificationStatusOf(selectedListing))]">
                    {{ labelForVerification(verificationStatusOf(selectedListing)) }}
                  </span>
                </div>
              </div>

              <div class="meta-grid">
                <div class="meta-box">
                  <span>Price</span>
                  <strong class="tabular">{{ formatPeso(selectedListing.price) }}</strong>
                </div>
                <div class="meta-box">
                  <span>Lot Area</span>
                  <strong class="tabular">{{ formatArea(selectedListing.area_value, selectedListing.area_unit) }}</strong>
                </div>
                <div class="meta-box">
                  <span>Barangay</span>
                  <strong>{{ barangayNameOf(selectedListing) }}</strong>
                </div>
                <div class="meta-box">
                  <span>Transaction</span>
                  <strong>{{ selectedListing.transaction_type === 'rent' ? 'For Rent' : 'For Sale' }}</strong>
                </div>
              </div>
            </div>

            <!-- Step 2: Private Supporting Documents -->
            <div class="inspector-section">
              <div style="display: flex; justify-content: space-between; align-items: center; gap: 0.75rem;">
                <span class="inspector-step-label">
                  2 · Supporting Documents ({{ selectedListing.documents.length }})
                </span>
                <span class="xs">Private 5-minute signed links</span>
              </div>

              <div v-if="selectedListing.documents.length === 0" class="alert alert-warning">
                <AppIcon class="alert-icon" name="alert-triangle" :size="17" />
                <span>
                  No title or tax declaration uploaded yet. <strong>Approve &amp; Verify</strong> stays disabled until the
                  landowner submits at least one supporting document.
                </span>
              </div>

              <div v-else class="doc-grid">
                <div v-for="doc in selectedListing.documents" :key="doc.listing_document_uuid" class="doc-row">
                  <div class="doc-row-info">
                    <span class="doc-icon-box">
                      <AppIcon name="file-text" :size="16" />
                    </span>
                    <div style="min-width: 0;">
                      <strong style="font-size: 0.875rem; display: block;">{{ formatDocLabel(doc.document_type) }}</strong>
                      <span class="xs">Uploaded {{ formatDate(doc.created_at) }}</span>
                    </div>
                  </div>
                  <button
                    class="btn btn-secondary btn-sm"
                    type="button"
                    @click="openSignedDocument(doc, selectedListing.title)"
                  >
                    <AppIcon name="eye" :size="14" />
                    <span>Preview</span>
                  </button>
                </div>
              </div>
            </div>

            <!-- Step 3: Moderator Note & Separated Actions -->
            <div class="inspector-section">
              <span class="inspector-step-label">3 · Verification Decision &amp; Visibility</span>

              <label class="field">
                <span class="field-label">Moderator review note</span>
                <textarea
                  v-model="noteDrafts[selectedListing.listing_uuid]"
                  class="textarea"
                  rows="2"
                  :placeholder="selectedListing.verification?.moderator_note || 'Add optional note (shown to the landowner if verification is rejected)...'"
                />
                <span v-if="selectedListing.verification?.moderator_note" class="xs">
                  Previous note: “{{ selectedListing.verification.moderator_note }}”
                </span>
              </label>

              <div class="mod-action-bar">
                <div class="mod-action-group">
                  <button
                    class="btn btn-primary"
                    type="button"
                    :disabled="actionBusyId === selectedListing.listing_uuid || selectedListing.documents.length === 0"
                    @click="updateVerification(selectedListing, 'verified')"
                  >
                    <AppIcon name="check-circle" :size="16" />
                    <span>Approve &amp; Verify</span>
                  </button>
                  <button
                    class="btn btn-danger-outline"
                    type="button"
                    :disabled="actionBusyId === selectedListing.listing_uuid"
                    @click="updateVerification(selectedListing, 'rejected')"
                  >
                    <AppIcon name="x-circle" :size="16" />
                    <span>Reject</span>
                  </button>
                </div>

                <div class="mod-action-group">
                  <button
                    v-if="selectedListing.status !== 'hidden'"
                    class="btn btn-ghost btn-sm"
                    type="button"
                    :disabled="actionBusyId === selectedListing.listing_uuid"
                    @click="updateListingVisibility(selectedListing, 'hidden')"
                  >
                    <AppIcon name="eye-off" :size="15" />
                    <span>Hide Listing</span>
                  </button>
                  <button
                    v-else
                    class="btn btn-secondary btn-sm"
                    type="button"
                    :disabled="actionBusyId === selectedListing.listing_uuid"
                    @click="updateListingVisibility(selectedListing, 'active')"
                  >
                    <AppIcon name="eye" :size="15" />
                    <span>Restore Listing</span>
                  </button>
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>

      <!-- TAB 2: FRAUD REPORTS -->
      <div v-if="activeTab === 'reports'" style="display: grid; gap: 1rem;">
        <div class="filter-pills">
          <button
            type="button"
            :class="['filter-pill', { active: reportFilter === 'open' }]"
            @click="reportFilter = 'open'"
          >
            <span>Open &amp; Reviewing</span>
            <span class="filter-pill-count">{{ openReportsCount }}</span>
          </button>
          <button
            type="button"
            :class="['filter-pill', { active: reportFilter === 'all' }]"
            @click="reportFilter = 'all'"
          >
            <span>All Reports</span>
            <span class="filter-pill-count">{{ reports.length }}</span>
          </button>
        </div>

        <div v-if="filteredReports.length === 0" class="empty-state">
          <AppIcon name="check-circle" :size="24" style="color: var(--color-brand);" />
          <strong>No fraud reports in this queue</strong>
          <p class="small">Community reports submitted from the Android app will appear here for triage.</p>
        </div>

        <article
          v-for="rep in filteredReports"
          :key="rep.listing_report_uuid"
          class="card"
          style="display: grid; gap: 0.9rem;"
        >
          <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap;">
            <div style="display: grid; gap: 0.2rem;">
              <h3 style="font-size: 1.05rem;">{{ rep.reason }}</h3>
              <p class="small">
                Listing: <strong style="color: var(--color-ink);">{{ listingTitleById(rep.listing_uuid) }}</strong>
                · Reported {{ formatDate(rep.created_at) }}
              </p>
            </div>
            <span :class="['badge', badgeClassForReport(rep.status)]">
              {{ rep.status }}
            </span>
          </div>

          <p v-if="rep.description" class="legal-note">{{ rep.description }}</p>

          <label class="field">
            <span class="field-label">Resolution note</span>
            <input
              v-model="reportNoteDrafts[rep.listing_report_uuid]"
              class="input"
              type="text"
              :placeholder="rep.resolution_note || 'Record action taken or reason for dismissal...'"
            />
          </label>

          <div class="mod-action-group">
            <button
              class="btn btn-primary btn-sm"
              type="button"
              :disabled="actionBusyId === rep.listing_report_uuid"
              @click="updateReport(rep, 'resolved')"
            >
              <AppIcon name="check-circle" :size="15" />
              <span>Resolve Report</span>
            </button>
            <button
              class="btn btn-secondary btn-sm"
              type="button"
              :disabled="actionBusyId === rep.listing_report_uuid"
              @click="updateReport(rep, 'reviewing')"
            >
              <AppIcon name="clock" :size="15" />
              <span>Mark Reviewing</span>
            </button>
            <button
              class="btn btn-ghost btn-sm"
              type="button"
              :disabled="actionBusyId === rep.listing_report_uuid"
              @click="updateReport(rep, 'dismissed')"
            >
              <AppIcon name="x" :size="15" />
              <span>Dismiss</span>
            </button>
          </div>
        </article>
      </div>

      <!-- TAB 3: TEAM ROLES (SYSADMIN ONLY) -->
      <div v-if="activeTab === 'roles' && isSysAdmin" style="display: grid; gap: 1rem;">
        <p class="small">
          Grant or revoke moderator and administrator permissions for registered Landsome accounts.
        </p>

        <div class="role-table-card">
          <div v-for="u in teamUsers" :key="u.user_uuid" class="role-row">
            <div style="display: flex; align-items: center; gap: 0.85rem; min-width: 0;">
              <span class="avatar-circle">{{ initialsFor(u.display_name, u.email) }}</span>
              <div style="display: grid; gap: 0.25rem; min-width: 0;">
                <strong style="font-family: var(--font-heading); font-size: 0.94rem;">{{ u.display_name }}</strong>
                <span class="small">{{ u.email }}</span>
                <div style="display: flex; flex-wrap: wrap; gap: 0.35rem;">
                  <span
                    v-for="role in (u.roles.length ? u.roles : ['standard user'])"
                    :key="role"
                    :class="[
                      'badge',
                      role === 'system_administrator'
                        ? 'badge-ink'
                        : role === 'administrator' || role === 'moderator'
                          ? 'badge-verified'
                          : 'badge-neutral',
                    ]"
                  >
                    {{ role.replace(/_/g, ' ') }}
                  </span>
                </div>
              </div>
            </div>

            <div class="mod-action-group">
              <button
                type="button"
                :class="['btn btn-sm', u.roles.includes('moderator') ? 'btn-danger-outline' : 'btn-secondary']"
                :disabled="actionBusyId === `${u.user_uuid}:moderator`"
                @click="toggleRole(u, 'moderator')"
              >
                {{ u.roles.includes('moderator') ? 'Revoke Moderator' : 'Grant Moderator' }}
              </button>
              <button
                type="button"
                :class="['btn btn-sm', u.roles.includes('administrator') ? 'btn-danger-outline' : 'btn-secondary']"
                :disabled="actionBusyId === `${u.user_uuid}:administrator`"
                @click="toggleRole(u, 'administrator')"
              >
                {{ u.roles.includes('administrator') ? 'Revoke Admin' : 'Grant Admin' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- INLINE SUPPORTING DOCUMENT PREVIEW MODAL -->
    <div
      v-if="previewDoc"
      class="modal-backdrop"
      role="dialog"
      aria-modal="true"
      :aria-label="`Document preview: ${previewDoc.documentType}`"
      @click.self="closeDocumentPreview"
    >
      <div class="modal modal-wide">
        <div class="modal-header">
          <div style="display: grid; gap: 0.2rem;">
            <span class="eyebrow">Private Supporting Document</span>
            <h2 style="font-size: 1.2rem;">{{ formatDocLabel(previewDoc.documentType) }}</h2>
            <p class="small">Listing: {{ previewDoc.listingTitle }}</p>
          </div>
          <div style="display: flex; align-items: center; gap: 0.5rem;">
            <a
              v-if="previewDoc.url"
              class="btn btn-secondary btn-sm"
              :href="previewDoc.url"
              target="_blank"
              rel="noopener noreferrer"
            >
              <AppIcon name="external-link" :size="14" />
              <span>Open in new tab</span>
            </a>
            <button class="icon-button" type="button" aria-label="Close preview" @click="closeDocumentPreview">
              <AppIcon name="x" :size="18" />
            </button>
          </div>
        </div>

        <div v-if="previewDoc.isLoading" class="empty-state">
          <AppIcon class="spin" name="refresh" :size="20" />
          <p class="small">Generating private 5-minute signed preview...</p>
        </div>

        <div v-else-if="previewDoc.error" class="alert alert-danger">
          <AppIcon class="alert-icon" name="alert-triangle" :size="18" />
          <span>{{ previewDoc.error }}</span>
        </div>

        <div
          v-if="previewDoc.url && !previewDoc.isLoading && !previewDoc.error"
          style="background: var(--color-surface-muted); border: 1px solid var(--color-line); border-radius: var(--radius-sm); padding: 0.5rem;"
        >
          <iframe
            v-if="previewDoc.isPdf"
            :src="previewDoc.url"
            :title="previewDoc.documentType"
            style="width: 100%; height: 70vh; border: 0; background: #ffffff; border-radius: 6px;"
          />
          <img
            v-else
            :src="previewDoc.url"
            :alt="`${previewDoc.documentType} for ${previewDoc.listingTitle}`"
            style="max-width: 100%; max-height: 70vh; object-fit: contain; display: block; margin: 0 auto; border-radius: 6px;"
            @error="onPreviewImageError"
          />
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; flex-wrap: wrap;">
          <span class="xs">Private signed link expires in 5 minutes · Press Esc to close</span>
          <button class="btn btn-ghost btn-sm" type="button" @click="closeDocumentPreview">Close</button>
        </div>
      </div>
    </div>
  </main>
</template>
