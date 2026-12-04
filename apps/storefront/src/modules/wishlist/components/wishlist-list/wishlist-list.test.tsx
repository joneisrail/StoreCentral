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

vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    children,
    href,
  }: {
    children: React.ReactNode
    href: string
  }) => <a href={href}>{children}</a>,
}))

import WishlistButton from "../wishlist-button"
import WishlistItem from "../wishlist-item"
import { WishlistProvider } from "../wishlist-provider"
import WishlistList from "./index"

afterEach(() => cleanup())

const EMPTY = "Your wishlist is empty."
const cards = () => document.querySelectorAll('[data-testid="card"]').length

describe("WishlistList", () => {
  it("shows the empty text only after the last card is removed", async () => {
    render(
      <WishlistProvider signedIn customerId="c1">
        <WishlistList productIds={["a", "b"]}>
          {["a", "b"].map((id) => (
            <WishlistItem key={id} productId={id}>
              <span data-testid="card">{id}</span>
              <WishlistButton productId={id} />
            </WishlistItem>
          ))}
        </WishlistList>
      </WishlistProvider>
    )
    await act(async () => {})
    expect(cards()).toBe(2)

    toggle.mockResolvedValueOnce({ ok: true, data: { product_ids: ["b"] } })
    await act(async () => {
      await userEvent.click(document.querySelector("button") as HTMLElement)
    })
    expect(cards()).toBe(1)
    expect(document.body.textContent).not.toContain(EMPTY)

    toggle.mockResolvedValueOnce({ ok: true, data: { product_ids: [] } })
    await act(async () => {
      await userEvent.click(document.querySelector("button") as HTMLElement)
    })
    expect(cards()).toBe(0)
    expect(document.body.textContent).toContain(EMPTY)
    expect(
      document.querySelector('[data-testid="wishlist-empty"] a[href="/store"]')
    ).not.toBeNull()
  })

  it("does not show the empty text while the list is still loading", async () => {
    render(
      <WishlistProvider signedIn customerId="c1">
        <WishlistList productIds={["a"]}>
          <span data-testid="card">a</span>
        </WishlistList>
      </WishlistProvider>
    )
    expect(cards()).toBe(1)
    expect(document.body.textContent).not.toContain(EMPTY)
  })
})
