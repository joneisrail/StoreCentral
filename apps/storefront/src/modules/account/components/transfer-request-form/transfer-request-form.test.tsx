// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../../test/render"

vi.mock("@lib/data/orders", () => ({ createTransferRequest: vi.fn() }))
vi.mock("@medusajs/icons", () => ({
  CheckCircleMiniSolid: () => null,
  XCircleSolid: () => null,
}))
vi.mock("@modules/checkout/components/submit-button", () => ({
  SubmitButton: ({ children }: { children: React.ReactNode }) => (
    <button>{children}</button>
  ),
}))

import TransferRequestForm from "./index"

afterEach(cleanup)

describe("TransferRequestForm", () => {
  it("links the Order ID label to its input", () => {
    const { container } = render(<TransferRequestForm />)
    const label = Array.from(container.querySelectorAll("label")).find(
      (l) => l.textContent === "Order ID"
    )
    expect(label?.htmlFor).toBeTruthy()
    const input = container.querySelector(`[id="${label!.htmlFor}"]`)
    expect(input?.getAttribute("name")).toBe("order_id")
  })
})
