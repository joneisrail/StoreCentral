/**
 * Resolve one real product and collection handle from the Store API. Read-only.
 * Never throws: any failure yields null plus a warning.
 * @param {{ backendUrl: string, publishableKey: string | null }} config
 * @param {typeof fetch} [fetchFn]
 * @returns {Promise<{ productHandle: string | null, collectionHandle: string | null, warnings: string[] }>}
 */
export async function lookupHandles(config, fetchFn = fetch) {
  /** @type {string[]} */
  const warnings = []
  /** @type {Record<string, string>} */
  const headers = {}
  if (config.publishableKey) headers["x-publishable-api-key"] = config.publishableKey

  /** @param {string} pathAndQuery @param {string} key @param {string} label */
  async function first(pathAndQuery, key, label) {
    try {
      const res = await fetchFn(`${config.backendUrl}${pathAndQuery}`, { headers })
      if (!res.ok) {
        warnings.push(`${label} lookup failed: HTTP ${res.status}`)
        return null
      }
      const body = await res.json()
      const handle = body?.[key]?.[0]?.handle
      if (typeof handle !== "string" || !handle) {
        warnings.push(`${label} lookup returned no ${label}`)
        return null
      }
      return handle
    } catch (err) {
      warnings.push(`${label} lookup failed: ${err instanceof Error ? err.message : String(err)}`)
      return null
    }
  }

  const productHandle = await first("/store/products?limit=1&fields=handle", "products", "product")
  const collectionHandle = await first("/store/collections?limit=1", "collections", "collection")
  return { productHandle, collectionHandle, warnings }
}
