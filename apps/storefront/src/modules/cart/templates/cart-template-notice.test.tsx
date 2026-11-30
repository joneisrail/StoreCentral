// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../test/render"

vi.mock("./items", () => ({ default: () => <div data-testid="items" /> }))
vi.mock("./summary", () => ({ default: () => null }))
vi.mock("../components/sign-in-prompt", () => ({ default: () => null }))
vi.mock("../components/empty-cart-message", () => ({
  default: () => <div data-testid="empty-cart-message" />,
}))

import CartTemplate from "./index"

afterEach(cleanup)

const q = (id: string) =>
  document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null

const cart = {
  id: "cart_1",
  items: [{ id: "li_1" }],
  region: { id: "reg_1" },
} as never

describe("CartTemplate notice", () => {
  it("renders the notice as an alert above the items", () => {
    render(<CartTemplate cart={cart} customer={null} notice="Fixed text." />)
    const alert = q("cart-error")
    expect(alert?.getAttribute("role")).toBe("alert")
    expect(alert?.textContent).toBe("Fixed text.")
    const items = q("items")!
    expect(
      alert!.compareDocumentPosition(items) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })

  it("renders the notice with an empty cart too", () => {
    render(<CartTemplate cart={null} customer={null} notice="Fixed text." />)
    expect(q("cart-error")?.textContent).toBe("Fixed text.")
  })

  it("renders nothing without a notice", () => {
    render(<CartTemplate cart={cart} customer={null} />)
    expect(q("cart-error")).toBeNull()
  })
})
