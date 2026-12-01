// @vitest-environment jsdom
import { StrictMode } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, render } from "../../../../test/render"

const list = vi.fn()
const merge = vi.fn()
vi.mock("@lib/data/wishlist", () => ({
  listWishlistAction: (...a: unknown[]) => list(...a),
  mergeGuestWishlistAction: (...a: unknown[]) => merge(...a),
  toggleWishlistAction: vi.fn(),
}))

import { WishlistProvider, useWishlistState } from "./index"

const KEY = "sc.wishlist.v1"
const flush = () => act(async () => {})
const shown = () => document.querySelector('[data-testid="ids"]')?.textContent

const Probe = () => {
  const { ids, status } = useWishlistState()
  return (
    <>
      <p data-testid="ids">{`${status}:${ids.join(",")}`}</p>
      <p data-testid="only">{ids.join(",")}</p>
    </>
  )
}

const ui = (signedIn: boolean, customerId: string | null = "cus_1") => (
  <StrictMode>
    <WishlistProvider signedIn={signedIn} customerId={customerId}>
      <Probe />
    </WishlistProvider>
  </StrictMode>
)

const deferred = <T,>() => {
  let resolve!: (v: T) => void
  const promise = new Promise<T>((r) => (resolve = r))
  return { promise, resolve }
}

beforeEach(() => {
  window.localStorage.clear()
  list.mockReset()
  merge.mockReset()
})
afterEach(() => cleanup())

describe("WishlistProvider", () => {
  it("loads the list once for a signed-in shopper under StrictMode", async () => {
    list.mockResolvedValue({ ok: true, data: { product_ids: ["p1"] } })
    render(ui(true))
    await flush()
    expect(list).toHaveBeenCalledTimes(1)
    expect(shown()).toBe("ready:p1")
  })

  it("merges once under StrictMode and the final ids come from after the merge", async () => {
    window.localStorage.setItem(KEY, '["p1","p2"]')
    const mergeCall = deferred<unknown>()
    merge.mockReturnValue(mergeCall.promise)
    // A list call (the old race) would answer with a pre-merge list.
    list.mockResolvedValue({ ok: true, data: { product_ids: ["stale"] } })
    const view = render(ui(false, null))
    await flush()
    expect(shown()).toBe("ready:p1,p2")
    view.rerender(ui(true))
    await flush()
    await act(async () => {
      mergeCall.resolve({
        ok: true,
        data: { product_ids: ["p1", "p2", "server"] },
      })
    })
    expect(merge).toHaveBeenCalledTimes(1)
    expect(merge).toHaveBeenCalledWith(["p1", "p2"])
    expect(list).not.toHaveBeenCalled()
    expect(window.localStorage.getItem(KEY)).toBeNull()
    expect(shown()).toBe("ready:p1,p2,server")
  })

  it("mounted signed in under StrictMode: one merge, and a stale list that lands after it cannot win", async () => {
    window.localStorage.setItem(KEY, '["p1","p2"]')
    const mergeCall = deferred<unknown>()
    const listCall = deferred<unknown>()
    merge.mockReturnValue(mergeCall.promise)
    list.mockReturnValue(listCall.promise)
    render(ui(true))
    await flush()
    await act(async () => {
      mergeCall.resolve({
        ok: true,
        data: { product_ids: ["p1", "p2", "server"] },
      })
    })
    // The pre-merge list answers last (only reachable if a list was asked for).
    await act(async () => {
      listCall.resolve({ ok: true, data: { product_ids: ["stale"] } })
    })
    expect(merge).toHaveBeenCalledTimes(1)
    expect(
      document.querySelector('[data-testid="only"]')?.textContent
    ).toBe("p1,p2,server")
  })

  it("keeps guest items and falls back to the list when the merge fails", async () => {
    window.localStorage.setItem(KEY, '["p1"]')
    merge.mockResolvedValue({ ok: false, error: "x" })
    list.mockResolvedValue({ ok: true, data: { product_ids: ["s"] } })
    render(ui(true))
    await flush()
    expect(merge).toHaveBeenCalledTimes(1)
    expect(window.localStorage.getItem(KEY)).toBe('["p1"]')
    expect(shown()).toBe("ready:s")
  })

  it("does not merge or call the server for guests", async () => {
    window.localStorage.setItem(KEY, '["p1"]')
    render(ui(false, null))
    await flush()
    expect(merge).not.toHaveBeenCalled()
    expect(list).not.toHaveBeenCalled()
    expect(shown()).toBe("ready:p1")
  })

  it("clears in-memory ids on sign-out; the guest list comes from storage", async () => {
    list.mockResolvedValue({ ok: true, data: { product_ids: ["mine"] } })
    const view = render(ui(true))
    await flush()
    expect(shown()).toBe("ready:mine")
    view.rerender(ui(false, null))
    await flush()
    expect(shown()).toBe("ready:")
  })

  it("never shows customer A's ids to customer B, even when B's list fails", async () => {
    list.mockResolvedValueOnce({ ok: true, data: { product_ids: ["a-only"] } })
    const view = render(ui(true, "cus_a"))
    await flush()
    expect(shown()).toBe("ready:a-only")
    const bList = deferred<unknown>()
    list.mockReturnValueOnce(bList.promise)
    view.rerender(ui(true, "cus_b"))
    // Before B's list arrives A's ids are already gone.
    expect(shown()).toBe("loading:")
    await act(async () => {
      bList.resolve({ ok: false, error: "x" })
    })
    expect(shown()).toBe("failed:")
  })

  it("ignores a late response for a previous customer", async () => {
    const aList = deferred<unknown>()
    list.mockReturnValueOnce(aList.promise)
    list.mockResolvedValueOnce({ ok: true, data: { product_ids: ["b1"] } })
    const view = render(ui(true, "cus_a"))
    await flush()
    view.rerender(ui(true, "cus_b"))
    await flush()
    await act(async () => {
      aList.resolve({ ok: true, data: { product_ids: ["a1"] } })
    })
    expect(shown()).toBe("ready:b1")
  })
})
