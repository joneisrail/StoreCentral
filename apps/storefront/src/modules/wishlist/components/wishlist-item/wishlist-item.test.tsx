// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, render, userEvent } from "../../../../test/render"

const toggle = vi.fn()
vi.mock("@lib/data/wishlist", () => ({
  listWishlistAction: vi
    .fn()
    .mockResolvedValue({ ok: true, data: { product_ids: ["a", "b"] } }),
  toggleWishlistAction: (...args: unknown[]) => toggle(...args),
  mergeGuestWishlistAction: vi.fn(),
}))

import WishlistButton from "../wishlist-button"
import { WishlistProvider } from "../wishlist-provider"
import WishlistItem from "./index"

afterEach(() => cleanup())

describe("WishlistItem", () => {
  it("removes a card from the grid when it is un-hearted, without a refresh", async () => {
    toggle.mockResolvedValue({ ok: true, data: { product_ids: ["b"] } })
    render(
      <WishlistProvider signedIn customerId="c1">
        <ul>
          {["a", "b"].map((id) => (
            <WishlistItem key={id} productId={id}>
              <span data-testid="card">{id}</span>
              <WishlistButton productId={id} />
            </WishlistItem>
          ))}
        </ul>
      </WishlistProvider>
    )
    await act(async () => {})
    expect(document.querySelectorAll('[data-testid="card"]')).toHaveLength(2)
    await act(async () => {
      await userEvent.click(document.querySelector("button") as HTMLElement)
    })
    const cards = Array.from(document.querySelectorAll('[data-testid="card"]'))
    expect(cards.map((c) => c.textContent)).toEqual(["b"])
  })
})
