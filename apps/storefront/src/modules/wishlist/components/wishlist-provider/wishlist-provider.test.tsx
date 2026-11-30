// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, render } from "../../../../test/render"

const list = vi.fn()
const merge = vi.fn()
vi.mock("@lib/data/wishlist", () => ({
  listWishlistAction: (...a: unknown[]) => list(...a),
  mergeGuestWishlistAction: (...a: unknown[]) => merge(...a),
  toggleWishlistAction: vi.fn(),
}))

import WishlistButton from "../wishlist-button"
import { WishlistProvider } from "./index"

const KEY = "sc.wishlist.v1"
const flush = () => act(async () => {})
const pressed = () =>
  document.querySelector("button")?.getAttribute("aria-pressed")

beforeEach(() => {
  window.localStorage.clear()
  list.mockReset()
  merge.mockReset()
})
afterEach(() => cleanup())

const ui = (signedIn: boolean) => (
  <WishlistProvider signedIn={signedIn}>
    <WishlistButton productId="p1" />
  </WishlistProvider>
)

describe("WishlistProvider", () => {
  it("loads the list once for signed-in shoppers", async () => {
    list.mockResolvedValue({ ok: true, data: { product_ids: ["p1"] } })
    render(ui(true))
    await flush()
    expect(list).toHaveBeenCalledTimes(1)
    expect(pressed()).toBe("true")
  })

  it("merges guest items once after sign-in and clears storage on success", async () => {
    window.localStorage.setItem(KEY, '["p1","p2"]')
    merge.mockResolvedValue({ ok: true, data: { product_ids: ["p1", "p2"] } })
    const view = render(ui(false))
    await flush()
    expect(pressed()).toBe("true")
    view.rerender(ui(true))
    await flush()
    expect(merge).toHaveBeenCalledTimes(1)
    expect(merge).toHaveBeenCalledWith(["p1", "p2"])
    expect(window.localStorage.getItem(KEY)).toBeNull()
    expect(list).not.toHaveBeenCalled()
    expect(pressed()).toBe("true")
  })

  it("keeps guest items and does not throw when the merge fails", async () => {
    window.localStorage.setItem(KEY, '["p1"]')
    merge.mockResolvedValue({ ok: false, error: "x" })
    list.mockResolvedValue({ ok: true, data: { product_ids: [] } })
    render(ui(true))
    await flush()
    expect(merge).toHaveBeenCalledTimes(1)
    expect(window.localStorage.getItem(KEY)).toBe('["p1"]')
    expect(pressed()).toBe("false")
  })

  it("does not merge or call the server for guests", async () => {
    window.localStorage.setItem(KEY, '["p1"]')
    render(ui(false))
    await flush()
    expect(merge).not.toHaveBeenCalled()
    expect(list).not.toHaveBeenCalled()
  })
})
