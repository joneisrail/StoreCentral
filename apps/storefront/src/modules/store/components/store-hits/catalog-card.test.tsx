// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../../test/render"
import type { CatalogHit } from "../../types"
import CatalogCard from "./catalog-card"
import { act, userEvent } from "../../../../test/render"

const quickView = vi.fn()

vi.mock("next/navigation", () => ({
  useParams: () => ({ countryCode: "us" }),
}))
vi.mock("../quick-view", () => ({
  default: (props: { open: boolean; handle: string; countryCode: string }) => {
    quickView(props)
    return props.open ? <div data-testid="quick-view-stub" /> : null
  },
}))

const quickAdd = vi.fn()

vi.mock("@lib/search-client", () => ({
  PRODUCT_INDEX_NAME: "product",
  priceAttribute: (field: string, currency: string) => `${field}_${currency}`,
  indexedCurrency: (currency: string) => currency,
}))
vi.mock("./quick-add", () => ({
  default: (props: Record<string, unknown>) => {
    quickAdd(props)
    return <div data-testid="quick-add-stub" />
  },
}))
vi.mock("@modules/wishlist/components/wishlist-button", () => ({
  default: ({ productId }: { productId: string }) => (
    <button data-testid="wishlist-stub">{productId}</button>
  ),
}))
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string
    children: React.ReactNode
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

afterEach(() => {
  cleanup()
  quickAdd.mockReset()
  quickView.mockReset()
})

const hit = {
  objectID: "prod_1",
  title: "Oud",
  handle: "oud",
  thumbnail: null,
  in_stock: false,
  single_variant_id: "variant_1",
  min_price_usd: 1000,
  max_price_usd: 1000,
  on_sale_usd: true,
} as unknown as CatalogHit

describe("CatalogCard", () => {
  it("renders badges, heart and quick add outside the link", () => {
    render(<CatalogCard hit={hit} currencyCode="usd" view="grid" />)

    const badges = Array.from(
      document.querySelectorAll("[data-testid=product-badge]")
    )
    expect(badges.map((b) => b.textContent)).toEqual(["Sold out", "Sale"])
    const link = document.querySelector("a") as HTMLElement
    expect(link.getAttribute("href")).toBe("/products/oud")
    expect(
      link.contains(document.querySelector("[data-testid=wishlist-stub]"))
    ).toBe(false)
    expect(
      link.contains(document.querySelector("[data-testid=quick-add-stub]"))
    ).toBe(false)
    expect(document.querySelector("[data-testid=wishlist-stub]")).not.toBeNull()
  })

  it("shows the first brand and omits the line when there is none", () => {
    const withBrand = { ...hit, brand: ["Lattafa", "Other"] } as CatalogHit
    render(<CatalogCard hit={withBrand} currencyCode="usd" view="grid" />)
    expect(
      document.querySelector("[data-testid=product-brand]")?.textContent
    ).toBe("Lattafa")
    cleanup()
    render(<CatalogCard hit={hit} currencyCode="usd" view="grid" />)
    expect(document.querySelector("[data-testid=product-brand]")).toBeNull()
  })

  it("passes stock and variant through to quick add", () => {
    render(<CatalogCard hit={hit} currencyCode="usd" view="grid" />)

    expect(quickAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        productId: "prod_1",
        title: "Oud",
        inStock: false,
        singleVariantId: "variant_1",
        href: "/products/oud",
      })
    )
  })

  it("switches layout between grid and list", () => {
    render(<CatalogCard hit={hit} currencyCode="usd" view="list" />)
    expect(
      document.querySelector("[data-testid=product-wrapper]")?.className
    ).toContain("flex")
    cleanup()
    render(<CatalogCard hit={hit} currencyCode="usd" view="grid" />)
    expect(
      document.querySelector("[data-testid=product-wrapper]")?.className
    ).not.toContain("flex")
  })

  it("loads the image lazily by default and eagerly with high priority when asked", () => {
    const withImage = { ...hit, thumbnail: "/oud.jpg" } as CatalogHit
    const { container } = render(
      <CatalogCard hit={withImage} currencyCode="usd" view="grid" />
    )
    const lazy = container.querySelector("img") as HTMLImageElement
    expect(lazy.getAttribute("loading")).toBe("lazy")
    expect(lazy.getAttribute("fetchpriority")).not.toBe("high")
    cleanup()

    const eager = render(
      <CatalogCard hit={withImage} currencyCode="usd" view="grid" priority />
    ).container.querySelector("img") as HTMLImageElement
    expect(eager.getAttribute("loading")).not.toBe("lazy")
    expect(eager.getAttribute("fetchpriority")).toBe("high")
  })

  it("shows a quick-view button for in-stock hits and opens the dialog", async () => {
    const inStock = { ...hit, in_stock: true } as CatalogHit
    render(<CatalogCard hit={inStock} currencyCode="usd" view="grid" />)
    const trigger = document.querySelector(
      "[aria-label='Quick view: Oud']"
    ) as HTMLButtonElement
    expect(trigger).not.toBeNull()
    expect(trigger.className).toContain("h-11 w-11")
    expect(document.querySelector("[data-testid=quick-view-stub]")).toBeNull()
    await act(async () => {
      await userEvent.click(trigger)
    })
    expect(document.querySelector("[data-testid=quick-view-stub]")).not.toBeNull()
    expect(quickView).toHaveBeenLastCalledWith(
      expect.objectContaining({ open: true, handle: "oud", countryCode: "us" })
    )
    expect(document.querySelector("a")?.getAttribute("href")).toBe("/products/oud")
  })

  it("reveals the eye on hover/focus in the grid but always shows it in the list", () => {
    const inStock = { ...hit, in_stock: true } as CatalogHit
    render(<CatalogCard hit={inStock} currencyCode="usd" view="grid" />)
    const gridEye = document.querySelector("[aria-label^='Quick view']")
    expect(gridEye?.className).toContain("opacity-0")
    expect(gridEye?.className).toContain("group-focus-within/card:opacity-100")
    cleanup()
    render(<CatalogCard hit={inStock} currencyCode="usd" view="list" />)
    expect(
      document.querySelector("[aria-label^='Quick view']")?.className
    ).not.toContain("opacity")
  })

  it("reveals the grid footer when anything in the card has focus", () => {
    render(<CatalogCard hit={hit} currencyCode="usd" view="grid" />)
    expect(
      document.querySelector("[data-testid=product-footer]")?.className
    ).toContain("small:group-focus-within/card:opacity-100")
  })

  it("treats a missing in_stock as purchasable and hides the button when sold out", () => {
    const unknown = { ...hit, in_stock: undefined } as unknown as CatalogHit
    render(<CatalogCard hit={unknown} currencyCode="usd" view="grid" />)
    expect(document.querySelector("[aria-label^='Quick view']")).not.toBeNull()
    cleanup()
    render(<CatalogCard hit={hit} currencyCode="usd" view="grid" />)
    expect(document.querySelector("[aria-label^='Quick view']")).toBeNull()
  })
})
