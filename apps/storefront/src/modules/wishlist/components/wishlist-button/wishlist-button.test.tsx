// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, render, userEvent } from "../../../../test/render"

const toggle = vi.fn()
const list = vi.fn()
vi.mock("@lib/data/wishlist", () => ({
  toggleWishlistAction: (...args: unknown[]) => toggle(...args),
  listWishlistAction: (...args: unknown[]) => list(...args),
  mergeGuestWishlistAction: vi.fn(),
}))

import { WishlistProvider, useWishlistState } from "../wishlist-provider"
import WishlistButton from "./index"

const Show = () => (
  <p data-testid="ids">{useWishlistState().ids.join(",")}</p>
)
const ERROR = "We couldn't update your wishlist. Please try again."
const button = () => document.querySelector("button") as HTMLButtonElement

const mount = (signedIn: boolean) =>
  render(
    <WishlistProvider signedIn={false}>
      <WishlistButton productId="prod_1" signedIn={signedIn} />
    </WishlistProvider>
  )

beforeEach(() => {
  window.localStorage.clear()
  toggle.mockReset()
  list.mockReset()
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe("WishlistButton", () => {
  it("has a 44px target, aria-pressed and the accessible names", async () => {
    mount(false)
    expect(button().className).toContain("h-11")
    expect(button().className).toContain("w-11")
    expect(button().getAttribute("aria-pressed")).toBe("false")
    expect(button().getAttribute("aria-label")).toBe("Add to wishlist")
    await act(async () => {
      await userEvent.click(button())
    })
    expect(button().getAttribute("aria-pressed")).toBe("true")
    expect(button().getAttribute("aria-label")).toBe("Remove from wishlist")
  })

  it("guests never call the server and persist to storage", async () => {
    mount(false)
    await act(async () => {
      await userEvent.click(button())
    })
    expect(toggle).not.toHaveBeenCalled()
    expect(window.localStorage.getItem("sc.wishlist.v1")).toBe('["prod_1"]')
  })

  it("still toggles in memory when storage throws", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied")
    })
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied")
    })
    mount(false)
    await act(async () => {
      await userEvent.click(button())
    })
    expect(button().getAttribute("aria-pressed")).toBe("true")
    await act(async () => {
      await userEvent.click(button())
    })
    expect(button().getAttribute("aria-pressed")).toBe("false")
  })

  it("signed-in calls the action and keeps the new state on success", async () => {
    toggle.mockResolvedValue({ ok: true, data: { product_ids: ["prod_1"] } })
    mount(true)
    await act(async () => {
      await userEvent.click(button())
    })
    expect(toggle).toHaveBeenCalledWith("prod_1", true)
    expect(button().getAttribute("aria-pressed")).toBe("true")
  })

  it("updates optimistically, then rolls back with the fixed text on failure", async () => {
    let resolve!: (v: unknown) => void
    toggle.mockReturnValue(new Promise((r) => (resolve = r)))
    mount(true)
    await act(async () => {
      await userEvent.click(button())
    })
    expect(button().getAttribute("aria-pressed")).toBe("true")
    await act(async () => {
      resolve({ ok: false, error: "x" })
    })
    expect(button().getAttribute("aria-pressed")).toBe("false")
    expect(document.querySelector('[role="alert"]')?.textContent).toBe(ERROR)
  })

  it("rolls back when the action throws", async () => {
    toggle.mockRejectedValue(new Error("boom"))
    mount(true)
    await act(async () => {
      await userEvent.click(button())
    })
    expect(button().getAttribute("aria-pressed")).toBe("false")
    expect(document.body.textContent).toContain(ERROR)
  })

  it("a fast double click sends one request", async () => {
    toggle.mockReturnValue(new Promise(() => {}))
    mount(true)
    await act(async () => {
      await userEvent.click(button())
      await userEvent.click(button())
    })
    expect(toggle).toHaveBeenCalledTimes(1)
  })

  it("is inert (44px, disabled) until a signed-in list has loaded", async () => {
    let resolveList!: (v: unknown) => void
    list.mockReturnValue(new Promise((r) => (resolveList = r)))
    render(
      <WishlistProvider signedIn customerId="cus_1">
        <WishlistButton productId="prod_1" />
      </WishlistProvider>
    )
    expect(button().disabled).toBe(true)
    expect(button().className).toContain("h-11")
    await act(async () => {
      await userEvent.click(button())
    })
    expect(toggle).not.toHaveBeenCalled()
    await act(async () => {
      resolveList({ ok: true, data: { product_ids: ["prod_1"] } })
    })
    expect(button().disabled).toBe(false)
    expect(button().getAttribute("aria-pressed")).toBe("true")
  })

  it("takes the saved ids from the server answer", async () => {
    toggle.mockResolvedValue({
      ok: true,
      data: { product_ids: ["prod_1", "other"] },
    })
    render(
      <WishlistProvider signedIn={false}>
        <WishlistButton productId="prod_1" signedIn />
        <Show />
      </WishlistProvider>
    )
    await act(async () => {
      await userEvent.click(button())
    })
    expect(document.querySelector('[data-testid="ids"]')?.textContent).toBe(
      "prod_1,other"
    )
  })

  it("does not propagate clicks to a parent", async () => {
    const onParent = vi.fn()
    render(
      <WishlistProvider signedIn={false}>
        <div onClick={onParent}>
          <WishlistButton productId="prod_1" />
        </div>
      </WishlistProvider>
    )
    await act(async () => {
      await userEvent.click(button())
    })
    expect(onParent).not.toHaveBeenCalled()
  })
})
