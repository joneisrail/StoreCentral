import { describe, expect, it, vi } from "vitest"
import { lookupHandles } from "./lookup.mjs"

const config = { backendUrl: "http://b:9000", publishableKey: "pk_test" }
const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body })

describe("lookupHandles", () => {
  it("returns first product and collection handles and sends the key header", async () => {
    const fetchFn = vi.fn(async (url: string, _init?: any) =>
      url.includes("/store/products") ? ok({ products: [{ handle: "p1" }] }) : ok({ collections: [{ handle: "c1" }] })
    )
    const r = await lookupHandles(config, fetchFn as any)
    expect(r.productHandle).toBe("p1")
    expect(r.collectionHandle).toBe("c1")
    expect(r.warnings).toEqual([])
    expect(fetchFn.mock.calls[0][0]).toBe("http://b:9000/store/products?limit=1&fields=handle")
    expect(fetchFn.mock.calls[0][1].headers["x-publishable-api-key"]).toBe("pk_test")
  })
  it("gives null plus a warning on HTTP failure", async () => {
    const fetchFn = async () => ({ ok: false, status: 503, json: async () => ({}) })
    const r = await lookupHandles(config, fetchFn as any)
    expect(r.productHandle).toBeNull()
    expect(r.collectionHandle).toBeNull()
    expect(r.warnings.length).toBeGreaterThan(0)
  })
  it("never throws when fetch throws", async () => {
    const fetchFn = async () => {
      throw new Error("boom")
    }
    const r = await lookupHandles(config, fetchFn as any)
    expect(r.productHandle).toBeNull()
    expect(r.warnings.join(" ")).toContain("boom")
  })
  it("gives null plus a warning for empty lists", async () => {
    const fetchFn = async (url: string) => ok(url.includes("products") ? { products: [] } : { collections: [] })
    const r = await lookupHandles(config, fetchFn as any)
    expect(r.productHandle).toBeNull()
    expect(r.collectionHandle).toBeNull()
    expect(r.warnings).toHaveLength(2)
  })
})
