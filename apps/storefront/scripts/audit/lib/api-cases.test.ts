import { describe, expect, it } from "vitest"
import { buildApiResult } from "../api.mjs"
import { buildApiCases, countBackendRequests, evaluateCase, FACET_BODY, redactHeaders, SLOW_P95_MS, timeCase } from "./api-cases.mjs"

const KEY = "pk_secret_publishable_0123456789"
const config = { backendUrl: "http://localhost:9000", publishableKey: KEY }

type Reply = { status?: number; throws?: boolean }
const fakeFetch = (replies: Reply[]) => {
  const calls: any[] = []
  const impl = async (url: string, init: any) => {
    const r = replies[calls.length] ?? { status: 200 }
    calls.push({ url, init })
    if (r.throws) throw new Error("boom")
    const status = r.status ?? 200
    return { ok: status >= 200 && status < 300, status, text: async () => "{}" }
  }
  return { impl, calls }
}

const getCase = { id: "regions", method: "GET", url: "http://x/store/regions", headers: {} }

describe("timeCase", () => {
  it("makes n + 1 calls and discards the first as warm-up", async () => {
    const f = fakeFetch([])
    const r = await timeCase(getCase, 30, f.impl)
    expect(f.calls).toHaveLength(31)
    expect(r.samples).toHaveLength(30)
    expect(r.errors).toBe(0)
    expect(r.statuses).toEqual({ "200": 30 })
  })

  it("counts a 500 as an error and keeps it out of the samples", async () => {
    const f = fakeFetch([{}, { status: 500 }, {}, {}])
    const r = await timeCase(getCase, 3, f.impl)
    expect(r.samples).toHaveLength(2)
    expect(r.errors).toBe(1)
    expect(r.statuses).toEqual({ "200": 2, "500": 1 })
  })

  it("counts a thrown fetch as an error", async () => {
    const f = fakeFetch([{}, { throws: true }, {}])
    const r = await timeCase(getCase, 2, f.impl)
    expect(r.samples).toHaveLength(1)
    expect(r.errors).toBe(1)
    expect(r.statuses).toEqual({ "200": 1, error: 1 })
  })

  it("does not count a failed warm-up request in errors", async () => {
    const f = fakeFetch([{ status: 500 }])
    const r = await timeCase(getCase, 2, f.impl)
    expect(f.calls).toHaveLength(3)
    expect(r.errors).toBe(0)
    expect(r.samples).toHaveLength(2)
  })

  it("sends method, headers and a JSON body", async () => {
    const f = fakeFetch([])
    await timeCase({ id: "p", method: "POST", url: "http://x", headers: { a: "b" }, body: { q: 1 } }, 1, f.impl)
    expect(f.calls[0].init.method).toBe("POST")
    expect(f.calls[0].init.headers.a).toBe("b")
    expect(f.calls[0].init.body).toBe('{"q":1}')
  })
})

describe("timeCase timeout", () => {
  const abortErr = (name: string) => Object.assign(new Error("aborted"), { name })

  it("counts a rejected TimeoutError/AbortError as timeout, not error, with no samples", async () => {
    let i = 0
    const impl = async () => {
      throw abortErr(i++ % 2 ? "AbortError" : "TimeoutError")
    }
    const r = await timeCase(getCase, 4, impl, 50)
    expect(r.samples).toEqual([])
    expect(r.statuses).toEqual({ timeout: 4 })
    expect(r.errors).toBe(4)
  })

  it("completes when the fetch never resolves until the signal aborts", async () => {
    const impl = (_url: string, init: any) =>
      new Promise((_res, rej) => init.signal.addEventListener("abort", () => rej(init.signal.reason)))
    const r = await timeCase(getCase, 2, impl, 20)
    expect(r.samples).toEqual([])
    expect(r.statuses).toEqual({ timeout: 2 })
  })

  it("covers the body read: a body that never resolves times out", async () => {
    const impl = async () => ({ ok: true, status: 200, text: () => new Promise(() => {}) })
    const r = await timeCase(getCase, 1, impl, 20)
    expect(r.samples).toEqual([])
    expect(r.statuses).toEqual({ timeout: 1 })
  })

  it("passes an abort signal to fetch", async () => {
    const f = fakeFetch([])
    await timeCase(getCase, 1, f.impl, 1000)
    expect(f.calls[0].init.signal).toBeInstanceOf(AbortSignal)
  })
})

describe("evaluateCase", () => {
  it("summarises only the 2xx samples and flags p95 over 500 ms", () => {
    const slow = evaluateCase({ id: "a", samples: [100, 200, 900], errors: 2, statuses: { "200": 3, "500": 2 } })
    expect(slow.stats).toEqual({ n: 3, min: 100, p50: 200, p95: 900, max: 900 })
    expect(slow.slow).toBe(true)
    expect(slow.errors).toBe(2)
    const fast = evaluateCase({ id: "b", samples: [10, 20, 30], errors: 0, statuses: { "200": 3 } })
    expect(fast.slow).toBe(false)
    expect(SLOW_P95_MS).toBe(500)
  })

  it("does not call a p95 of exactly 500 slow, and reports no stats with no samples", () => {
    expect(evaluateCase({ id: "c", samples: [500], errors: 0, statuses: { "200": 1 } }).slow).toBe(false)
    const none = evaluateCase({ id: "d", samples: [], errors: 3, statuses: { error: 3 } })
    expect(none.stats).toBeNull()
    expect(none.slow).toBe(false)
  })
})

describe("redactHeaders", () => {
  it("hides the publishable key and authorization case-insensitively and keeps the rest", () => {
    const out = redactHeaders({
      "X-Publishable-API-Key": KEY,
      Authorization: "Bearer abc",
      authorization: "Bearer def",
      "content-type": "application/json",
    })
    expect(out["X-Publishable-API-Key"]).toBe("[redacted]")
    expect(out.Authorization).toBe("[redacted]")
    expect(out.authorization).toBe("[redacted]")
    expect(out["content-type"]).toBe("application/json")
  })
})

describe("buildApiCases", () => {
  const handles = { productHandle: "some-product", collectionHandle: "some-col" }
  const ids = (list: any[]) => list.map((c) => c.id)

  it("covers the listed endpoints with the publishable key header", () => {
    const list = buildApiCases(config, handles, {})
    expect(ids(list)).toEqual([
      "regions",
      "products-list",
      "product-by-handle",
      "categories",
      "collections",
      "search-typed",
      "search-facet-fragrance-family",
      "search-sort",
    ])
    for (const c of list) expect(c.headers["x-publishable-api-key"]).toBe(KEY)
    expect(list.find((c: any) => c.id === "products-list")!.url).toContain("limit=12")
    expect(list.find((c: any) => c.id === "product-by-handle")!.url).toContain("some-product")
    expect((list.find((c: any) => c.id === "search-typed")!.body as any).queries[0].filters).toEqual({ q: "dior" })
  })

  it("omits the product case when there is no handle", () => {
    expect(ids(buildApiCases(config, { productHandle: null, collectionHandle: null }, {}))).not.toContain("product-by-handle")
  })

  it("uses the exact facet body", () => {
    const facet = buildApiCases(config, handles, {}).find((c: any) => c.id === "search-facet-fragrance-family")!
    expect(JSON.stringify(facet.body)).toBe(
      '{"queries":[{"entity":"product","pagination":{"take":0},"search_options":{"facets":[{"field":"fragrance_family","limit":200}],"count":"none"}}]}'
    )
    expect(FACET_BODY).toEqual(facet.body)
  })

  it("adds direct Meilisearch cases only when both env vars are set", () => {
    expect(ids(buildApiCases(config, handles, { MEILI_URL: "http://m:7700" }))).not.toContain("meili-health")
    const list = buildApiCases(config, handles, { MEILI_URL: "http://m:7700/", MEILI_SEARCH_KEY: "search-key-xyz" })
    expect(ids(list)).toEqual(expect.arrayContaining(["meili-health", "meili-search"]))
    const search = list.find((c: any) => c.id === "meili-search")!
    expect(search.url).toBe("http://m:7700/indexes/product/search")
    expect(search.headers.authorization).toBe("Bearer search-key-xyz")
    expect(search.headers["x-publishable-api-key"]).toBeUndefined()
  })
})

describe("countBackendRequests", () => {
  it("counts only backend-origin requests and groups by method and path without query", () => {
    const out = countBackendRequests(
      [
        { method: "GET", url: "http://localhost:9000/store/products?limit=4" },
        { method: "GET", url: "http://localhost:9000/store/products?limit=8" },
        { method: "POST", url: "http://localhost:9000/store/search" },
        { method: "GET", url: "http://localhost:8000/us/store" },
        { method: "GET", url: "not a url" },
      ],
      "http://localhost:9000"
    )
    expect(out.total).toBe(3)
    expect(out.endpoints).toEqual([
      { endpoint: "GET /store/products", count: 2 },
      { endpoint: "POST /store/search", count: 1 },
    ])
  })
})

describe("saved output", () => {
  it("buildApiResult never contains the publishable key, Meili key or an authorization value", () => {
    const secret = { backendUrl: "http://localhost:9000", publishableKey: "pk_test_SECRET123" }
    const cases = buildApiCases(secret, { productHandle: "p", collectionHandle: null }, { MEILI_URL: "http://m", MEILI_SEARCH_KEY: "search-key-xyz" })
    cases[0].headers.Authorization = "Bearer TOPSECRET"
    const results = cases.map((c: any) => evaluateCase({ id: c.id, samples: [10, 20], errors: 0, statuses: { "200": 2 } }))
    const out = buildApiResult({
      cases,
      results,
      samples: 2,
      timeoutMs: 15000,
      pageRequests: [{ id: "home", path: "/", status: 200, failed: null, total: 0, endpoints: [] }],
      config: secret,
    } as any)
    const text = JSON.stringify(out)
    expect(text).not.toContain("pk_test_SECRET123")
    expect(text).not.toContain("TOPSECRET")
    expect(text).not.toContain("search-key-xyz")
    expect(text).toContain("[redacted]")
    expect((out as any).tool.timeoutMs).toBe(15000)
    expect((out as any).tool.searchBodyNote).toContain("filters")
    expect((out as any).endpoints).toHaveLength(cases.length)
  })

  it("keeps the facet body byte-exact in the saved case", () => {
    expect(JSON.stringify(FACET_BODY)).toBe(
      '{"queries":[{"entity":"product","pagination":{"take":0},"search_options":{"facets":[{"field":"fragrance_family","limit":200}],"count":"none"}}]}'
    )
  })
})
