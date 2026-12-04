// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../../test/render"
import { ProductCardView } from "./index"

afterEach(cleanup)

describe("ProductCardView", () => {
  it("clamps a very long title to two lines and lets the root shrink", () => {
    const title = "A".repeat(300)
    const { container } = render(
      <ProductCardView title={title} href="/products/x" priceLabel="$10.00" />
    )
    const titleEl = container.querySelector('[data-testid="product-title"]')
    expect(titleEl?.textContent).toBe(title)
    expect(titleEl?.className).toContain("line-clamp-2")
    expect(container.querySelector('[data-testid="product-wrapper"]')?.className).toContain("min-w-0")
    expect(container.querySelector("a")?.className).toContain("min-w-0")
  })

  it("uses the same 4:5 ratio class for placeholder and image", () => {
    const empty = render(<ProductCardView title="T" href="/p" />)
    const placeholder = empty.container.querySelector('[data-testid="product-thumbnail"]')
    expect(placeholder?.className).toContain("aspect-[4/5]")
    expect(placeholder?.querySelector("svg")).not.toBeNull()
    cleanup()
    const withImage = render(
      <ProductCardView title="T" href="/p" thumbnail="https://example.com/a.jpg" />
    )
    const image = withImage.container.querySelector('[data-testid="product-thumbnail"]')
    expect(image?.className).toContain("aspect-[4/5]")
    expect(image?.querySelector("img")).not.toBeNull()
  })

  it("passes a sizes hint per layout and keeps the thumbnail decorative", () => {
    const grid = render(
      <ProductCardView title="T" href="/p" thumbnail="https://example.com/a.jpg" />
    )
    const gridImg = grid.container.querySelector("img") as HTMLImageElement
    expect(gridImg.getAttribute("sizes")).toContain("25vw")
    expect(gridImg.getAttribute("alt")).toBe("")
    cleanup()
    const list = render(
      <ProductCardView
        title="T"
        href="/p"
        layout="list"
        thumbnail="https://example.com/a.jpg"
      />
    )
    expect(
      list.container.querySelector("img")?.getAttribute("sizes")
    ).toContain("40vw")
  })

  it("keeps badges clear of the actions slot", () => {
    const { container } = render(
      <ProductCardView
        title="T"
        href="/p"
        badges={["New"]}
        actions={<button type="button">Heart</button>}
      />
    )
    const badge = container.querySelector('[data-testid="product-badge"]')
    expect((badge?.parentElement as HTMLElement).style.right).toBe("3.5rem")
  })

  it("shows the original price struck through beside the sale price", () => {
    const { container } = render(
      <ProductCardView
        title="T"
        href="/p"
        priceLabel="$8.00"
        originalPriceLabel="$10.00"
      />
    )
    const original = container.querySelector('[data-testid="original-price"]')
    expect(original?.textContent).toBe("$10.00")
    expect(original?.className).toContain("line-through")
    const price = container.querySelector('[data-testid="price"]')
    expect(price?.textContent).toBe("$8.00")
    expect(price?.className).toContain("text-charcoal")
  })

  it("renders a trimmed brand line above the title", () => {
    const { container } = render(
      <ProductCardView title="Khamrah" href="/p" brand="  Lattafa " />
    )
    const brand = container.querySelector('[data-testid="product-brand"]')
    const title = container.querySelector('[data-testid="product-title"]')
    expect(brand?.textContent).toBe("Lattafa")
    expect(brand?.className).toContain("truncate")
    expect(brand?.getAttribute("title")).toBe("Lattafa")
    expect(
      brand!.compareDocumentPosition(title!) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })

  it("renders no brand element when brand is blank, null or missing", () => {
    for (const brand of ["", "   ", null, undefined]) {
      const { container } = render(
        <ProductCardView title="T" href="/p" brand={brand} />
      )
      expect(container.querySelector('[data-testid="product-brand"]')).toBeNull()
      cleanup()
    }
  })

  it("keeps the footer in the DOM, revealed by opacity only on desktop grid", () => {
    const { container } = render(
      <ProductCardView
        title="T"
        href="/p"
        footer={<button type="button">Add</button>}
      />
    )
    const footer = container.querySelector('[data-testid="product-footer"]')!
    expect(footer.querySelector("button")?.textContent).toBe("Add")
    const cls = footer.className.split(/\s+/)
    expect(cls).toContain("small:[@media(hover:hover)]:opacity-0")
    expect(cls).not.toContain("small:opacity-0")
    expect(cls).toContain("small:group-hover/card:opacity-100")
    expect(cls).toContain("small:focus-within:opacity-100")
    expect(cls).not.toContain("hidden")
    expect(cls).not.toContain("invisible")
    expect(container.firstElementChild?.className.split(/\s+/)).toContain(
      "group/card"
    )
  })

  it("keeps the footer always visible in the list layout", () => {
    const { container } = render(
      <ProductCardView
        title="T"
        href="/p"
        layout="list"
        footer={<button type="button">Add</button>}
      />
    )
    const footer = container.querySelector('[data-testid="product-footer"]')!
    expect(footer.className).not.toContain("opacity-0")
    expect(footer.className).not.toContain("hidden")
    expect(footer.className).not.toContain("invisible")
  })

  it("links to href", () => {
    const { container } = render(<ProductCardView title="T" href="/products/abc" />)
    expect(container.querySelector("a")?.getAttribute("href")).toBe("/products/abc")
  })

  it("shows badges as pills over the image", () => {
    const { container } = render(
      <ProductCardView title="T" href="/p" badges={["Sale", "New"]} />
    )
    const badges = container.querySelectorAll('[data-testid="product-badge"]')
    expect(Array.from(badges).map((b) => b.textContent)).toEqual(["Sale", "New"])
    expect(badges[0].className).toContain("bg-paper")
    expect(badges[0].className).toContain("text-gold-deep")
    expect(badges[1].className).toContain("text-charcoal")
  })

  it("mutes the Sold out badge", () => {
    const { container } = render(
      <ProductCardView title="T" href="/p" badges={["Sold out"]} />
    )
    expect(
      container.querySelector('[data-testid="product-badge"]')?.className
    ).toContain("text-warm-grey")
  })

  it("renders actions outside the link and keeps the link free of buttons", () => {
    const { container } = render(
      <ProductCardView
        title="T"
        href="/p"
        actions={<button type="button">Heart</button>}
        footer={<button type="button">Quick add</button>}
      />
    )
    const link = container.querySelector("a")
    expect(link?.querySelector("button")).toBeNull()
    expect(link?.contains(container.querySelector('[data-testid="product-actions"]'))).toBe(false)
    expect(container.querySelector('[data-testid="product-actions"] button')?.textContent).toBe("Heart")
    expect(container.querySelector('[data-testid="product-footer"] button')?.textContent).toBe("Quick add")
  })

  it("switches the wrapper class for the list layout", () => {
    const grid = render(<ProductCardView title="T" href="/p" />)
    const gridClass = grid.container.querySelector('[data-testid="product-wrapper"]')?.className
    cleanup()
    const list = render(<ProductCardView title="T" href="/p" layout="list" />)
    const listClass = list.container.querySelector('[data-testid="product-wrapper"]')?.className
    expect(listClass).not.toBe(gridClass)
    expect(listClass).toContain("flex")
    expect(gridClass).not.toContain("flex ")
  })

  it("renders no badges, actions or footer by default", () => {
    const { container } = render(<ProductCardView title="T" href="/p" />)
    expect(container.querySelector('[data-testid="product-badge"]')).toBeNull()
    expect(container.querySelector('[data-testid="product-actions"]')).toBeNull()
    expect(container.querySelector('[data-testid="product-footer"]')).toBeNull()
    expect(container.querySelector('[data-testid="product-wrapper"]')?.className).toBe("min-w-0")
  })

  it("keeps every badge on one line", () => {
    render(
      <ProductCardView
        title="T"
        href="/p"
        badges={["Sold out", "Sale"]}
        actions={<span />}
      />
    )
    const badges = document.querySelectorAll('[data-testid="product-badge"]')
    expect(badges).toHaveLength(2)
    for (const badge of Array.from(badges)) {
      expect(badge.className).toContain("whitespace-nowrap")
    }
  })

  it("reveals the grid footer on card focus-within but not in the list layout", () => {
    const grid = render(
      <ProductCardView title="T" href="/p" footer={<button>Add</button>} />
    )
    expect(
      grid.container.querySelector('[data-testid="product-footer"]')?.className
    ).toContain("small:group-focus-within/card:opacity-100")
    cleanup()
    const list = render(
      <ProductCardView
        title="T"
        href="/p"
        layout="list"
        footer={<button>Add</button>}
      />
    )
    expect(
      list.container.querySelector('[data-testid="product-footer"]')?.className
    ).not.toContain("opacity")
  })
})

vi.mock("@lib/data/wishlist", () => ({
  listWishlistAction: vi.fn(),
  toggleWishlistAction: vi.fn(),
  mergeGuestWishlistAction: vi.fn(),
}))
