// @vitest-environment jsdom
import { CHECKOUT_ERROR_MESSAGES } from "@lib/util/checkout-errors"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, render, userEvent } from "../../../../test/render"

const h = vi.hoisted(() => ({ removeLineAction: vi.fn() }))

vi.mock("@lib/data/checkout-actions", () => ({
  removeLineAction: h.removeLineAction,
}))
vi.mock("next/navigation", () => ({ usePathname: () => "/us/store" }))
vi.mock("@modules/products/components/thumbnail", () => ({
  default: () => null,
}))
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    children,
    href,
    ...rest
  }: {
    children: React.ReactNode
    href?: string
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

import CartDropdown from "./index"

const line = (id: string, variantId: string, size: string) => ({
  id,
  title: size,
  product_id: "prod_1",
  product_title: "Oud Wood",
  product_handle: "oud-wood",
  variant_id: variantId,
  quantity: 1,
  unit_price: 100,
  total: 100,
  created_at: id,
  variant: { id: variantId, title: size },
})

const cartWith = (items: unknown[]) =>
  ({
    id: "cart_1",
    currency_code: "usd",
    subtotal: 100 * items.length,
    items,
  }) as never

const openDrawer = (container: HTMLElement) =>
  act(() => {
    container.firstElementChild?.dispatchEvent(
      new MouseEvent("mouseover", { bubbles: true })
    )
  })

const lines = () =>
  Array.from(document.querySelectorAll('[data-testid="cart-item"]'))
const removeButton = (row: Element) =>
  row.querySelector(
    '[data-testid="cart-item-remove-button"] button'
  ) as HTMLButtonElement

beforeEach(() => h.removeLineAction.mockReset())
afterEach(cleanup)

describe("CartDropdown", () => {
  it("shows two variants of one product as two lines with their own remove", async () => {
    h.removeLineAction.mockResolvedValue({ ok: true })
    const { container } = render(
      <CartDropdown
        cart={cartWith([
          line("li_1", "var_50", "50 ml"),
          line("li_2", "var_100", "100 ml"),
        ])}
      />
    )
    openDrawer(container)
    expect(lines()).toHaveLength(2)
    const hundred = lines().find((row) =>
      row.textContent?.includes("100 ml")
    ) as Element
    await act(async () => {
      await userEvent.click(removeButton(hundred))
    })
    expect(h.removeLineAction).toHaveBeenCalledWith("li_2")
  })

  it("shows the empty state after the last line is removed", async () => {
    h.removeLineAction.mockResolvedValue({ ok: true })
    const view = render(
      <CartDropdown cart={cartWith([line("li_1", "var_50", "50 ml")])} />
    )
    openDrawer(view.container)
    await act(async () => {
      await userEvent.click(removeButton(lines()[0]))
    })
    expect(h.removeLineAction).toHaveBeenCalledWith("li_1")

    // The action revalidates the carts tag; the layout re-renders the drawer.
    view.rerender(<CartDropdown cart={cartWith([])} />)
    openDrawer(view.container)
    expect(lines()).toHaveLength(0)
    expect(document.body.textContent).toContain("Your shopping bag is empty.")
  })

  it("shows the mapped text and keeps the line when removal fails", async () => {
    h.removeLineAction.mockResolvedValue({
      ok: false,
      code: "network",
      error: CHECKOUT_ERROR_MESSAGES.network,
    })
    const { container } = render(
      <CartDropdown cart={cartWith([line("li_1", "var_50", "50 ml")])} />
    )
    openDrawer(container)
    await act(async () => {
      await userEvent.click(removeButton(lines()[0]))
    })
    expect(lines()).toHaveLength(1)
    expect(document.body.textContent).toContain(CHECKOUT_ERROR_MESSAGES.network)
  })

  it("does not nest a link inside a button (axe nested-interactive)", () => {
    const { container } = render(<CartDropdown cart={cartWith([])} />)
    expect(container.querySelector("button a, a button")).toBeNull()
    const link = container.querySelector('[data-testid="nav-cart-link"]')
    expect(link?.tagName).toBe("A")
    expect(link?.getAttribute("href")).toBe("/cart")
  })

  it("keeps the cart link a 44px target that never wraps its label", () => {
    const { container } = render(<CartDropdown cart={cartWith([])} />)
    const cls = container.querySelector('[data-testid="nav-cart-link"]')
      ?.className as string
    expect(cls).toContain("min-h-[44px]")
    expect(cls).toContain("whitespace-nowrap")
    expect(cls).toContain("min-w-[44px]")
  })

  it("closes on Escape and returns focus to the cart link", async () => {
    const { container } = render(<CartDropdown cart={cartWith([])} />)
    openDrawer(container)
    expect(document.querySelector('[data-testid="nav-cart-dropdown"]')).not.toBeNull()
    const emptyAction = document.querySelector(
      '[data-testid="nav-cart-dropdown"] a'
    ) as HTMLElement
    emptyAction.focus()
    await act(async () => {
      await userEvent.keyboard("{Escape}")
      // let the 150ms leave transition finish
      await new Promise((resolve) => setTimeout(resolve, 400))
    })
    expect(document.querySelector('[data-testid="nav-cart-dropdown"]')).toBeNull()
    expect(document.activeElement).toBe(
      container.querySelector('[data-testid="nav-cart-link"]')
    )
  })

  it("does not open on keyboard focus of the cart link", async () => {
    const { container } = render(<CartDropdown cart={cartWith([])} />)
    await act(async () => {
      await userEvent.tab()
    })
    expect(document.activeElement).toBe(
      container.querySelector('[data-testid="nav-cart-link"]')
    )
    expect(document.querySelector('[data-testid="nav-cart-dropdown"]')).toBeNull()
  })
})
