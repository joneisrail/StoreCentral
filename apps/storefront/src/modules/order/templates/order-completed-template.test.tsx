// @vitest-environment jsdom
import type { HttpTypes } from "@medusajs/types"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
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
vi.mock("@modules/products/components/thumbnail", () => ({
  default: () => <div />,
}))
vi.mock("@lib/content/site-pages", () => ({ getSitePageHref: () => null }))

import OrderCompletedTemplate from "./order-completed-template"

const order = {
  id: "order_1",
  display_id: 7,
  email: "a@b.co",
  currency_code: "usd",
  created_at: "2026-01-01T00:00:00Z",
  items: [],
  shipping_address: { first_name: "A", last_name: "B" },
  shipping_methods: [{ name: "Standard", total: 5 }],
  subtotal: 10,
  total: 15,
  tax_total: 0,
  shipping_total: 5,
  discount_total: 0,
  gift_card_total: 0,
} as unknown as HttpTypes.StoreOrder

describe("OrderCompletedTemplate", () => {
  it("renders exactly one h1 and keeps its test id", async () => {
    const html = renderToStaticMarkup(await OrderCompletedTemplate({ order }))
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1)
    expect(html).toContain('data-testid="order-complete-container"')
    expect(html).toContain("Thank you")
  })
})
