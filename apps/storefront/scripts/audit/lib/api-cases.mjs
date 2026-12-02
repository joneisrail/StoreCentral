// API and search latency cases. Read-only: GETs, plus POST /store/search (a read) and Meilisearch search.
import { summarise } from "./stats.mjs"

/** An endpoint whose p95 is over this is flagged. */
export const SLOW_P95_MS = 500
export const DEFAULT_TIMEOUT_MS = 15_000
const REDACTED = "[redacted]"

/** @typedef {{ id: string, method: "GET" | "POST", url: string, headers: Record<string, string>, body?: unknown }} ApiCase */

/** The facet query the fragrance hub sends (verified against the live endpoint). */
export const FACET_BODY = {
  queries: [
    {
      entity: "product",
      pagination: { take: 0 },
      search_options: { facets: [{ field: "fragrance_family", limit: 200 }], count: "none" },
    },
  ],
}

/**
 * Copy of the headers with the publishable key and any authorization value replaced.
 * @param {Record<string, string>} headers
 * @returns {Record<string, string>}
 */
export function redactHeaders(headers) {
  /** @type {Record<string, string>} */
  const out = {}
  for (const [k, v] of Object.entries(headers ?? {})) {
    const name = k.toLowerCase()
    out[k] = name === "x-publishable-api-key" || name === "authorization" ? REDACTED : v
  }
  return out
}

/**
 * @param {{ backendUrl: string, publishableKey: string | null }} config
 * @param {{ productHandle: string | null, collectionHandle?: string | null }} handles
 * @param {Record<string, string | undefined>} [env] MEILI_URL and MEILI_SEARCH_KEY (a search-only key) enable the direct Meilisearch cases
 * @returns {ApiCase[]}
 */
export function buildApiCases(config, handles, env = process.env) {
  const base = config.backendUrl
  /** @type {Record<string, string>} */
  const headers = {}
  if (config.publishableKey) headers["x-publishable-api-key"] = config.publishableKey
  /** @type {ApiCase[]} */
  const cases = [
    { id: "regions", method: "GET", url: `${base}/store/regions`, headers },
    { id: "products-list", method: "GET", url: `${base}/store/products?limit=12`, headers },
  ]
  if (handles.productHandle) {
    cases.push({
      id: "product-by-handle",
      method: "GET",
      url: `${base}/store/products?handle=${encodeURIComponent(handles.productHandle)}`,
      headers,
    })
  }
  cases.push(
    { id: "categories", method: "GET", url: `${base}/store/product-categories?limit=100`, headers },
    { id: "collections", method: "GET", url: `${base}/store/collections?limit=100`, headers },
    {
      id: "search-typed",
      method: "POST",
      url: `${base}/store/search`,
      headers: { ...headers, "content-type": "application/json" },
      body: { queries: [{ entity: "product", filters: { q: "dior" }, pagination: { take: 8 } }] },
    },
    {
      id: "search-facet-fragrance-family",
      method: "POST",
      url: `${base}/store/search`,
      headers: { ...headers, "content-type": "application/json" },
      body: FACET_BODY,
    },
    {
      id: "search-sort",
      method: "POST",
      url: `${base}/store/search`,
      headers: { ...headers, "content-type": "application/json" },
      body: { queries: [{ entity: "product", pagination: { take: 12, order: { created_at: "DESC" } } }] },
    }
  )
  const meili = (env.MEILI_URL ?? "").replace(/\/+$/, "")
  const meiliKey = env.MEILI_SEARCH_KEY
  if (meili && meiliKey) {
    const auth = { authorization: `Bearer ${meiliKey}` }
    cases.push(
      { id: "meili-health", method: "GET", url: `${meili}/health`, headers: {} },
      {
        id: "meili-search",
        method: "POST",
        url: `${meili}/indexes/product/search`,
        headers: { ...auth, "content-type": "application/json" },
        body: { q: "dior", limit: 8 },
      }
    )
  }
  return cases
}

/**
 * Sequential timing. n + 1 requests are made: the first is a warm-up (connection setup, caches) and is
 * discarded, neither timed nor counted as an error. Of the n measured, non-2xx, thrown and timed-out
 * requests are errors and are excluded from `samples`. Every request, including the full body read, is
 * bounded by `timeoutMs`; an abort or timeout is counted under the `timeout` status key.
 * @param {{ id?: string, method: string, url: string, headers: Record<string, string>, body?: unknown }} c
 * @param {number} n
 * @param {(url: string, init: any) => Promise<any>} [fetchImpl]
 * @param {number} [timeoutMs]
 * @returns {Promise<{ id: string, samples: number[], errors: number, statuses: Record<string, number> }>}
 */
export async function timeCase(c, n, fetchImpl = fetch, timeoutMs = DEFAULT_TIMEOUT_MS) {
  /** @type {number[]} */
  const samples = []
  /** @type {Record<string, number>} */
  const statuses = {}
  let errors = 0
  const body = c.body === undefined ? undefined : JSON.stringify(c.body)
  for (let i = 0; i <= n; i++) {
    const warmup = i === 0
    const signal = AbortSignal.timeout(timeoutMs)
    const started = performance.now()
    /** @type {() => void} */
    let off = () => {}
    try {
      // raced against the signal so a fetch or body read that ignores it still ends at the deadline
      const aborted = new Promise((_, reject) => {
        const onAbort = () => reject(signal.reason ?? Object.assign(new Error("timeout"), { name: "TimeoutError" }))
        signal.addEventListener("abort", onAbort, { once: true })
        off = () => signal.removeEventListener("abort", onAbort)
      })
      const res = await Promise.race([
        (async () => {
          const r = await fetchImpl(c.url, { method: c.method, headers: c.headers, body, signal })
          await r.text() // the full body is part of the response time
          return r
        })(),
        aborted,
      ])
      const ms = performance.now() - started
      if (warmup) continue
      statuses[String(res.status)] = (statuses[String(res.status)] ?? 0) + 1
      if (res.status >= 200 && res.status < 300) samples.push(Math.round(ms * 10) / 10)
      else errors++
    } catch (err) {
      if (warmup) continue
      const name = /** @type {any} */ (err)?.name
      const key = name === "TimeoutError" || name === "AbortError" ? "timeout" : "error"
      statuses[key] = (statuses[key] ?? 0) + 1
      errors++
    } finally {
      off()
    }
  }
  return { id: c.id ?? c.url, samples, errors, statuses }
}

/**
 * @param {{ id: string, samples: number[], errors: number, statuses: Record<string, number> }} result
 */
export function evaluateCase(result) {
  const stats = summarise(result.samples)
  return { ...result, stats, slow: stats !== null && stats.p95 > SLOW_P95_MS }
}

/**
 * Backend requests a page made in the browser, grouped by method and path (query string dropped).
 * @param {Array<{ method: string, url: string }>} requests
 * @param {string} backendUrl
 * @returns {{ total: number, endpoints: Array<{ endpoint: string, count: number }> }}
 */
export function countBackendRequests(requests, backendUrl) {
  let origin
  try {
    origin = new URL(backendUrl).origin
  } catch {
    return { total: 0, endpoints: [] }
  }
  /** @type {Map<string, number>} */
  const counts = new Map()
  let total = 0
  for (const r of requests) {
    let u
    try {
      u = new URL(r.url)
    } catch {
      continue
    }
    if (u.origin !== origin) continue
    total++
    const key = `${r.method} ${u.pathname}`
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return {
    total,
    endpoints: [...counts].map(([endpoint, count]) => ({ endpoint, count })).sort((a, b) => b.count - a.count || a.endpoint.localeCompare(b.endpoint)),
  }
}
