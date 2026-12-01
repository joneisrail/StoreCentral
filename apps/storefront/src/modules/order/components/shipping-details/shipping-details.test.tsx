// @vitest-environment jsdom
import type { HttpTypes } from "@medusajs/types"
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../../test/render"

vi.mock("@modules/common/components/divider", () => ({
  default: () => <hr />,
}))

import type { OrderTracking } from "@lib/util/tracking"
import ShippingDetails from "./index"

afterEach(cleanup)

const WAITING = "Tracking will appear here once your order ships."

const order = {
  email: "a@b.co",
  currency_code: "usd",
  shipping_address: { first_name: "A", last_name: "B" },
  shipping_methods: [{ name: "Standard", total: 5 }],
} as unknown as HttpTypes.StoreOrder

const label = (tracking_number: string, tracking_url: string) => ({
  tracking_number,
  tracking_url,
})

const view = (tracking?: OrderTracking[]) => (
  <ShippingDetails order={order} tracking={tracking} />
)

describe("order tracking", () => {
  it("shows the waiting text with no fulfillment", () => {
    const { container } = render(view(undefined))
    expect(container.textContent).toContain(WAITING)
    expect(container.querySelector("a[href]")).toBeNull()
  })

  it("shows the waiting text when a fulfillment has no labels", () => {
    const { container } = render(view([{ id: "ful_1", labels: [] }]))
    expect(container.textContent).toContain(WAITING)
    expect(
      container.querySelectorAll('[data-testid="tracking-waiting"]')
    ).toHaveLength(1)
  })

  it("links an https tracking URL with rel and target", () => {
    const { container } = render(
      view([
        {
          id: "ful_1",
          labels: [label("1Z999", "https://carrier.example/track?n=1Z999")],
        },
      ])
    )
    const a = container.querySelector('[data-testid="tracking-link"]')!
    expect(a.getAttribute("href")).toBe("https://carrier.example/track?n=1Z999")
    expect(a.getAttribute("rel")).toBe("noopener noreferrer")
    expect(a.getAttribute("target")).toBe("_blank")
    expect(a.textContent).toBe("1Z999")
    expect(container.textContent).not.toContain(WAITING)
  })

  it("links an http URL too", () => {
    const { container } = render(
      view([{ id: "f", labels: [label("N1", "http://carrier.example/t/N1")] }])
    )
    expect(container.querySelector("a")?.getAttribute("href")).toBe(
      "http://carrier.example/t/N1"
    )
  })

  it.each([
    ["javascript:", "javascript:alert(1)"],
    ["data:", "data:text/html,<script>alert(1)</script>"],
    ["relative", "/track/1Z999"],
    ["protocol-relative", "//evil.example/x"],
    ["malformed", "http//not a url"],
    ["ftp:", "ftp://carrier.example/x"],
    ["uppercase JAVASCRIPT:", "JAVASCRIPT:alert(1)"],
  ])("renders the number as plain text for a %s URL", (_name, url) => {
    const { container } = render(
      view([{ id: "f", labels: [label("1Z999", url)] }])
    )
    expect(container.querySelector("a[href]")).toBeNull()
    expect(
      container.querySelector('[data-testid="tracking-number"]')?.textContent
    ).toBe("1Z999")
  })

  it("lists several fulfillments", () => {
    const { container } = render(
      view([
        { id: "f1", labels: [label("AAA", "https://c.example/AAA")] },
        { id: "f2", labels: [label("BBB", "javascript:void(0)")] },
      ])
    )
    expect(
      container.querySelectorAll('[data-testid="fulfillment-tracking"]')
    ).toHaveLength(2)
    expect(container.textContent).toContain("Shipment 1")
    expect(container.textContent).toContain("Shipment 2")
    expect(container.textContent).toContain("AAA")
    expect(container.textContent).toContain("BBB")
    expect(container.querySelectorAll("a[href]")).toHaveLength(1)
  })

  it("never links a label_url", () => {
    const { container } = render(
      view([
        {
          id: "f",
          labels: [
            {
              tracking_number: "N1",
              label_url: "https://c.example/l.pdf",
            } as never,
          ],
        },
      ])
    )
    expect(container.querySelector("a[href]")).toBeNull()
    expect(container.textContent).toContain("N1")
  })
})
