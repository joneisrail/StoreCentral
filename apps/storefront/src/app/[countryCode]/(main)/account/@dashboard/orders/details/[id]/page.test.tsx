// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../../../../../../test/render"

const data = vi.hoisted(() => ({
  retrieveOrder: vi.fn(),
  retrieveOrderTracking: vi.fn(),
  retrieveCustomer: vi.fn(),
}))
vi.mock("@lib/data/require-customer", () => ({
  requireCustomerAuth: vi.fn().mockResolvedValue({ authorization: "Bearer t" }),
}))
vi.mock("@lib/data/orders", () => ({
  retrieveOrder: data.retrieveOrder,
  retrieveOrderTracking: data.retrieveOrderTracking,
}))
vi.mock("@lib/data/customer", () => ({
  retrieveCustomer: data.retrieveCustomer,
}))
vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND")
  }),
}))
vi.mock("@modules/order/templates/order-details-template", () => ({
  default: ({ order }: { order: { id: string } }) => (
    <div data-testid="order-template">{order.id}</div>
  ),
}))

import { ORDER_DETAIL_FIELDS } from "@lib/util/order-fields"
import OrderDetailPage, { generateMetadata } from "./page"

afterEach(cleanup)
beforeEach(() => {
  vi.clearAllMocks()
  data.retrieveOrderTracking.mockResolvedValue([])
  data.retrieveCustomer.mockResolvedValue({ id: "cus_A" })
})

const props = { params: Promise.resolve({ id: "order_1" }) }

describe("account order detail ownership", () => {
  it("renders the order of the signed-in customer", async () => {
    data.retrieveOrder.mockResolvedValue({
      id: "order_1",
      display_id: 7,
      customer_id: "cus_A",
    })
    const { container } = render(await OrderDetailPage(props))
    expect(container.textContent).toContain("order_1")
  })

  it("is not found for another customer's order", async () => {
    data.retrieveOrder.mockResolvedValue({
      id: "order_1",
      display_id: 7,
      customer_id: "cus_B",
    })
    await expect(OrderDetailPage(props)).rejects.toThrow("NEXT_NOT_FOUND")
    await expect(generateMetadata(props)).rejects.toThrow("NEXT_NOT_FOUND")
    expect(data.retrieveOrderTracking).not.toHaveBeenCalled()
  })

  it("is not found for a guest order with no customer", async () => {
    data.retrieveOrder.mockResolvedValue({ id: "order_1", customer_id: null })
    await expect(OrderDetailPage(props)).rejects.toThrow("NEXT_NOT_FOUND")
  })

  it("requests customer_id additively so ownership can be checked", () => {
    expect(ORDER_DETAIL_FIELDS.split(",")).toContain("+customer_id")
  })
})
