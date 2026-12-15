import type { ApiEnvelope, CatalogItem } from '~/utils/listings'

export function useLandsomeApi() {
  const config = useRuntimeConfig()
  async function get<T>(path: string, query?: Record<string, string | number | string[]>): Promise<T> {
    const res = await $fetch<ApiEnvelope<T>>(`/api/${path}`, { query })
    return unwrap(res)
  }
  return { get, supabaseUrl: String(config.public.supabaseUrl) }
}

export function useCatalog() {
  const barangays = useState<CatalogItem[]>('catalog-barangays', () => [])
  const landTypes = useState<CatalogItem[]>('catalog-land-types', () => [])
  async function load() {
    if (barangays.value.length && landTypes.value.length) return
    const { get } = useLandsomeApi()
    const [b, t] = await Promise.all([
      get<CatalogItem[]>('barangays', { limit: 100 }),
      get<CatalogItem[]>('land-types', { limit: 100 }),
    ])
    barangays.value = b
    landTypes.value = t
  }
  const barangayName = (id?: string) => barangays.value.find(b => b.barangay_uuid === id)?.name || 'Baybay City'
  const landTypeName = (id?: string) => landTypes.value.find(t => t.land_type_uuid === id)?.name || 'Land'
  return { barangays, landTypes, load, barangayName, landTypeName }
}

export function useCompareSelection() {
  const ids = useState<string[]>('compare-ids', () => [])
  function toggle(id: string) {
    ids.value = ids.value.includes(id)
      ? ids.value.filter(x => x !== id)
      : ids.value.length < MAX_COMPARE ? [...ids.value, id] : ids.value
  }
  return { ids, toggle, has: (id: string) => ids.value.includes(id) }
}
