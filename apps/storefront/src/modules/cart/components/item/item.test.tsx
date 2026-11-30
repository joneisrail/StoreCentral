// @vitest-environment jsdom
import { CHECKOUT_ERROR_MESSAGES } from "@lib/util/checkout-errors"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, render, userEvent } from "../../../../test/render"

const h = vi.hoisted(() => ({
  updateLineAction: vi.fn(),
  removeLineAction: vi.fn(),
}))

vi.mock("@lib/data/checkout-actions", () => ({
  updateLineAction: h.updateLineAction,
  removeLineAction: h.removeLineAction,
}))
vi.mock("@modules/products/components/thumbnail", () => ({
  default: () => null,
}))
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}))

import Item from "./index"

const stockFail = {
  ok: false,
  code: "insufficient_stock",
  error: CHECKOUT_ERROR_MESSAGES.insufficient_stock,
}

const line = (variant: Record<string, unknown> | undefined, quantity = 1) =>
  ({
    id: "li_1",
    title: "Oud Wood",
    product_title: "Oud Wood",
    product_handle: "oud-wood",
    quantity,
    unit_price: 100,
    total: 100 * quantity,
    variant,
  }) as never

const renderItem = (item: never) =>
  render(
    <table>
      <tbody>
        <Item item={item} currencyCode="usd" />
      </tbody>
    </table>
  )

const select = () =>
  document.querySelector(
    '[data-testid="product-select-button"]'
  ) as HTMLSelectElement
const optionValues = () =>
  Array.from(select().options)
    .map((o) => o.value)
    .filter((v) => v !== "")
const errorText = () =>
  document.querySelector('[data-testid="product-error-message"]')
    ?.textContent ?? null

beforeEach(() => {
  h.updateLineAction.mockReset()
  h.removeLineAction.mockReset()
})
afterEach(cleanup)

describe("cart Item quantity", () => {
  it("offers no more than the tracked stock", () => {
    renderItem(
      line({
        id: "var_1",
        manage_inventory: true,
        allow_backorder: false,
        inventory_quantity: 3,
      })
    )
    expect(optionValues()).toEqual(["1", "2", "3"])
    expect(select().value).toBe("1")
  })

  it("falls back to 1..10 when the variant has no stock data", () => {
    renderItem(line({ id: "var_1", manage_inventory: true }))
    expect(optionValues()).toEqual(
      Array.from({ length: 10 }, (_, i) => String(i + 1))
    )
  })

  it("falls back to 1..10 when the variant is missing", () => {
    renderItem(line(undefined))
    expect(optionValues()).toHaveLength(10)
  })

  it("has no duplicate options", () => {
    renderItem(line({ id: "var_1", manage_inventory: false }))
    expect(new Set(optionValues()).size).toBe(optionValues().length)
  })

  it("shows the mapped stock text and keeps the quantity when the server rejects", async () => {
    h.updateLineAction.mockResolvedValue(stockFail)
    renderItem(line({ id: "var_1", manage_inventory: true }, 2))
    await act(async () => {
      await userEvent.selectOptions(select(), "7")
    })
    expect(h.updateLineAction).toHaveBeenCalledWith({
      lineId: "li_1",
      quantity: 7,
    })
    expect(errorText()).toBe(CHECKOUT_ERROR_MESSAGES.insufficient_stock)
    expect(select().value).toBe("2")
  })

  it("shows no error after a successful change", async () => {
    h.updateLineAction.mockResolvedValue({ ok: true })
    renderItem(line({ id: "var_1", manage_inventory: false }))
    await act(async () => {
      await userEvent.selectOptions(select(), "3")
    })
    expect(h.updateLineAction).toHaveBeenCalledWith({
      lineId: "li_1",
      quantity: 3,
    })
    expect(errorText()).toBeNull()
  })

  it("shows fixed text if the action itself throws", async () => {
    h.updateLineAction.mockRejectedValue(new Error("hunter2 internal"))
    renderItem(line({ id: "var_1", manage_inventory: false }))
    await act(async () => {
      await userEvent.selectOptions(select(), "3")
    })
    expect(errorText()).toBe(CHECKOUT_ERROR_MESSAGES.unknown)
    expect(document.body.textContent).not.toContain("hunter2")
  })
})

describe("cart Item remove", () => {
  it("calls removeLineAction with the line id", async () => {
    h.removeLineAction.mockResolvedValue({ ok: true })
    renderItem(line({ id: "var_1" }))
    const button = document.querySelector(
      '[data-testid="product-delete-button"] button'
    ) as HTMLButtonElement
    expect(button.getAttribute("aria-label")).toBe("Remove item")
    await act(async () => {
      await userEvent.click(button)
    })
    expect(h.removeLineAction).toHaveBeenCalledWith("li_1")
  })

  it("shows the mapped text when removal fails", async () => {
    h.removeLineAction.mockResolvedValue({
      ok: false,
      code: "network",
      error: CHECKOUT_ERROR_MESSAGES.network,
    })
    renderItem(line({ id: "var_1" }))
    await act(async () => {
      await userEvent.click(
        document.querySelector(
          '[data-testid="product-delete-button"] button'
        ) as HTMLButtonElement
      )
    })
    expect(document.body.textContent).toContain(CHECKOUT_ERROR_MESSAGES.network)
    const button = document.querySelector(
      '[data-testid="product-delete-button"] button'
    ) as HTMLButtonElement
    expect(button.disabled).toBe(false)
  })
})
