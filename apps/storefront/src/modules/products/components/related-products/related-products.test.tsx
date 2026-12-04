// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../../test/render"

const listProducts = vi.fn()
vi.mock("@lib/data/products", () => ({
  listProducts: (...args: unknown[]) => listProducts(...args),
}))
vi.mock("@lib/data/regions", () => ({
  getRegion: async () => ({ id: "reg_1" }),
}))
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    href,
    children,
  }: {
    href: string
    children: React.ReactNode
  }) => <a href={href}>{children}</a>,
}))
vi.mock("../product-preview", () => ({
  default: ({ product }: { product: { title: string } }) => (
    <p>{product.title}</p>
  ),
}))

import RelatedProducts from "./index"

const current = {
  id: "p0",
  title: "Current",
  handle: "current",
  collection_id: "col_1",
} as never

const prod = (id: string) => ({ id, title: `Title ${id}`, handle: id })

beforeEach(() => listProducts.mockReset())
afterEach(cleanup)

describe("RelatedProducts", () => {
  it("renders nothing when there are no related products", async () => {
    listProducts.mockResolvedValue({ response: { products: [prod("p0")] } })
    const ui = await RelatedProducts({ product: current, countryCode: "us" })
    const { container } = render(<>{ui}</>)
    expect(container.innerHTML).toBe("")
  })

  it("renders a header and a rail with one item per product", async () => {
    listProducts.mockResolvedValue({
      response: { products: [prod("p0"), prod("a"), prod("b")] },
    })
    const ui = await RelatedProducts({ product: current, countryCode: "us" })
    const { container } = render(<>{ui}</>)
    const h2 = container.querySelector("h2")
    expect(h2?.id).toBe("related-products-heading")
    expect(
      container.querySelector("section")?.getAttribute("aria-labelledby")
    ).toBe("related-products-heading")
    const rail = container.querySelector('[data-testid="product-rail"]')
    expect(rail?.querySelectorAll(":scope > li")).toHaveLength(2)
  })
})

describe("undefined utility class", () => {
  it("is no longer carried by the related section", async () => {
    listProducts.mockResolvedValue({
      response: { products: [prod("p0"), prod("a")] },
    })
    const ui = await RelatedProducts({ product: current, countryCode: "us" })
    const { container } = render(<>{ui}</>)
    expect(container.querySelector(".product-page-constraint")).toBeNull()
  })
})
