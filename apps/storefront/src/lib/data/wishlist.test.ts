import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@lib/config", () => ({ sdk: { client: { fetch: vi.fn() } } }))
vi.mock("./cookies", () => ({ getAuthHeaders: vi.fn() }))

import { sdk } from "@lib/config"
import { getAuthHeaders } from "./cookies"
import {
  listWishlistAction,
  mergeGuestWishlistAction,
  toggleWishlistAction,
} from "./wishlist"

const fetchMock = vi.mocked(sdk.client.fetch)
const authMock = vi.mocked(getAuthHeaders)
const FAIL = {
  ok: false,
  error: "We couldn't update your wishlist. Please try again.",
}

beforeEach(() => {
  vi.clearAllMocks()
  authMock.mockResolvedValue({ authorization: "Bearer t" })
})

describe("wishlist actions", () => {
  it("lists with the auth headers", async () => {
    fetchMock.mockResolvedValueOnce({ product_ids: ["a"] } as never)
    expect(await listWishlistAction()).toEqual({
      ok: true,
      data: { product_ids: ["a"] },
    })
    expect(fetchMock.mock.calls[0][0]).toBe("/store/customers/me/wishlist")
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      method: "GET",
      headers: { authorization: "Bearer t" },
    })
  })

  it("adds with only product_id and removes by path", async () => {
    fetchMock.mockResolvedValue({ product_ids: [] } as never)
    await toggleWishlistAction("prod_1", true)
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      method: "POST",
      body: { product_id: "prod_1" },
    })
    await toggleWishlistAction("prod_1", false)
    expect(fetchMock.mock.calls[1][0]).toBe(
      "/store/customers/me/wishlist/prod_1"
    )
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ method: "DELETE" })
  })

  it("merges at most 100 unique string ids", async () => {
    fetchMock.mockResolvedValueOnce({ product_ids: [] } as never)
    const ids = Array.from({ length: 120 }, (_, i) => `p${i}`)
    await mergeGuestWishlistAction([...ids, "p1", 5 as never])
    const opts = fetchMock.mock.calls[0][1] as {
      body: { product_ids: string[] }
    }
    expect(opts.body.product_ids).toHaveLength(100)
  })

  it("fails with fixed text, never throws, when signed out or on error", async () => {
    authMock.mockResolvedValueOnce(undefined as never)
    expect(await listWishlistAction()).toEqual(FAIL)
    expect(fetchMock).not.toHaveBeenCalled()
    fetchMock.mockRejectedValueOnce(new Error("secret backend text"))
    expect(await toggleWishlistAction("a", true)).toEqual(FAIL)
    fetchMock.mockResolvedValueOnce({ nope: 1 } as never)
    expect(await listWishlistAction()).toEqual(FAIL)
  })
})
