import { beforeEach, describe, expect, it, vi } from "vitest"

const listProducts = vi.fn()
let failure: Error | null = null
// Throw from a plain wrapper: a throwing vi.fn is reported as a test failure
// by this vitest version even when the code under test catches it.
vi.mock("@lib/data/products", () => ({
  listProducts: (...args: unknown[]) => {
    if (failure) {
      throw failure
    }
    return listProducts(...args)
  },
}))

import { getQuickViewProduct } from "./quick-view"

beforeEach(() => {
  listProducts.mockReset()
  failure = null
})

describe("getQuickViewProduct", () => {
  it("returns the product and passes handle and country through", async () => {
    const product = { id: "p1", handle: "oud" }
    listProducts.mockResolvedValue({ response: { products: [product] } })
    await expect(
      getQuickViewProduct({ handle: "oud", countryCode: "us" })
    ).resolves.toEqual({ ok: true, product })
    expect(listProducts).toHaveBeenCalledWith(
      expect.objectContaining({
        countryCode: "us",
        queryParams: expect.objectContaining({ handle: "oud", limit: 1 }),
      })
    )
  })

  it("returns a generic error when the product is missing", async () => {
    listProducts.mockResolvedValue({ response: { products: [] } })
    await expect(
      getQuickViewProduct({ handle: "x", countryCode: "us" })
    ).resolves.toEqual({ ok: false, error: "We couldn't load this product." })
  })

  it("never throws and leaks no internal text when the fetch rejects", async () => {
    failure = new Error("secret db password")
    const result = await getQuickViewProduct({ handle: "x", countryCode: "us" })
    expect(result).toEqual({ ok: false, error: "We couldn't load this product." })
  })

  it("rejects a blank handle without fetching", async () => {
    const result = await getQuickViewProduct({ handle: " ", countryCode: "us" })
    expect(result.ok).toBe(false)
    expect(listProducts).not.toHaveBeenCalled()
  })
})
