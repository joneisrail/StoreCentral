// @vitest-environment jsdom
import { CHECKOUT_ERROR_MESSAGES } from "@lib/util/checkout-errors"
import { ToastProvider } from "@modules/common/components/toast"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, render, userEvent } from "../../../../test/render"

const h = vi.hoisted(() => ({
  addLineAction: vi.fn(),
  replace: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
}))

vi.mock("@lib/data/checkout-actions", () => ({
  addLineAction: h.addLineAction,
}))
vi.mock("next/navigation", () => ({
  useParams: () => ({ countryCode: "us" }),
  usePathname: () => "/us/products/oud-wood",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ replace: h.replace, push: h.push, refresh: h.refresh }),
}))
vi.mock("@lib/hooks/use-in-view", () => ({ useIntersection: () => true }))
vi.mock("@lib/hooks/use-footer-in-view", () => ({ useFooterInView: () => false }))
vi.mock("../product-price", () => ({ default: () => null }))
vi.mock("./mobile-actions", () => ({ default: () => null }))

import ProductActions from "./index"

const product = {
  id: "prod_1",
  title: "Oud Wood",
  options: [{ id: "opt_size", title: "Size" }],
  variants: [
    {
      id: "var_50",
      manage_inventory: false,
      options: [{ option_id: "opt_size", value: "50 ml" }],
    },
  ],
} as never

const addButton = () =>
  document.querySelector(
    '[data-testid="add-product-button"]'
  ) as HTMLButtonElement

const setup = () =>
  render(
    <ToastProvider>
      <ProductActions product={product} region={{ id: "reg_1" } as never} />
    </ToastProvider>
  )

beforeEach(() => {
  for (const fn of Object.values(h)) {
    fn.mockReset()
  }
})
afterEach(cleanup)

describe("ProductActions options", () => {
  it("renders no options wrapper for a single-variant product", () => {
    setup()
    expect(
      document.querySelector('[data-testid="product-options-wrapper"]')
    ).toBeNull()
  })
})

describe("ProductActions add to cart", () => {
  it("adds through addLineAction", async () => {
    h.addLineAction.mockResolvedValue({ ok: true })
    setup()
    await act(async () => {
      await userEvent.click(addButton())
    })
    expect(h.addLineAction).toHaveBeenCalledWith({
      variantId: "var_50",
      quantity: 1,
      countryCode: "us",
    })
    expect(document.body.textContent).not.toContain("Couldn't add to cart")
  })

  it("shows the mapped text when the add fails", async () => {
    h.addLineAction.mockResolvedValue({
      ok: false,
      code: "insufficient_stock",
      error: CHECKOUT_ERROR_MESSAGES.insufficient_stock,
    })
    setup()
    await act(async () => {
      await userEvent.click(addButton())
    })
    expect(document.body.textContent).toContain("Couldn't add to cart")
    expect(document.body.textContent).toContain(
      CHECKOUT_ERROR_MESSAGES.insufficient_stock
    )
    expect(addButton().disabled).toBe(false)
  })

  it("add button uses the shared Button shape with no ! overrides", () => {
    setup()
    const cls = addButton().className
    expect(cls).toContain("rounded-soft")
    expect(cls).toContain("min-h-[44px]")
    expect(cls.split(" ").filter((c) => c.startsWith("!"))).toEqual([])
  })

  it("adds once when clicked twice in the same tick", async () => {
    let finish: (value: { ok: true }) => void = () => {}
    h.addLineAction.mockImplementation(
      () => new Promise((resolve) => (finish = resolve))
    )
    setup()
    const button = addButton()
    // Both clicks land before React re-renders the disabled state.
    await act(async () => {
      button.click()
      button.click()
    })
    expect(h.addLineAction).toHaveBeenCalledTimes(1)
    await act(async () => {
      finish({ ok: true })
    })
    await act(async () => {
      await userEvent.click(addButton())
    })
    expect(h.addLineAction).toHaveBeenCalledTimes(2)
  })

  it("shows fixed text if the action throws", async () => {
    h.addLineAction.mockRejectedValue(new Error("hunter2"))
    setup()
    await act(async () => {
      await userEvent.click(addButton())
    })
    expect(document.body.textContent).toContain(CHECKOUT_ERROR_MESSAGES.unknown)
    expect(document.body.textContent).not.toContain("hunter2")
  })
})

vi.mock("@lib/data/wishlist", () => ({
  listWishlistAction: vi.fn(),
  toggleWishlistAction: vi.fn(),
  mergeGuestWishlistAction: vi.fn(),
}))
