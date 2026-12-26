// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { HttpTypes } from "@medusajs/types"
import type { ResolvedSection } from "@lib/content/homepage-sections"
import type { ReactElement } from "react"
// The browser build streams async components; @types/react-dom has no entry for it.
// @ts-expect-error untyped subpath
import { renderToReadableStream } from "react-dom/server.browser"
import { cleanup, render } from "../../../test/render"

const getHomepageSections = vi.fn()
const listSectionProducts = vi.fn()
const listBrandTiles = vi.fn()
const listShopTiles = vi.fn()
const fetchFamilyCounts = vi.fn()
const content = vi.hoisted(() => ({
  statement: null as { text: string } | null,
  action: "https://x.test/f" as string | null,
}))

vi.mock("@lib/data/homepage", () => ({
  getHomepageSections: (...args: unknown[]) => getHomepageSections(...args),
  listSectionProducts: (...args: unknown[]) => listSectionProducts(...args),
  listBrandTiles: () => listBrandTiles(),
  listShopTiles: () => listShopTiles(),
}))

vi.mock("@lib/data/fragrance-counts", () => ({
  fetchFamilyCounts: () => fetchFamilyCounts(),
}))

vi.mock("@lib/content/homepage", () => ({
  homepageContent: {
    get statement() {
      return content.statement
    },
    promos: [],
    editorial: [],
    occasionsTitle: "Shop by occasion",
    occasions: [],
    discoverySpotlight: null,
    authenticity: [],
    videoReviews: [],
    journal: [],
    seoIntro: null,
  },
  getNewsletterAction: () => content.action,
}))

vi.mock("@modules/common/components/safe-image", () => ({
  default: () => null,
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

vi.mock("@modules/products/components/product-preview", () => ({
  ProductCardView: ({ title }: { title: string }) => <span>{title}</span>,
}))

import HomeSections, { ProductSections, SectionProducts } from "./home-sections"

const region = { id: "reg_1" } as HttpTypes.StoreRegion
const latest: ResolvedSection = {
  id: "new-arrivals",
  title: "New arrivals",
  kind: "latest",
}
const product = {
  id: "p1",
  title: "Oud",
  handle: "oud",
} as HttpTypes.StoreProduct

const tile = (id: string) => ({
  id,
  handle: id,
  name: id.toUpperCase(),
  imageUrl: null,
})

beforeEach(() => {
  getHomepageSections.mockReset().mockResolvedValue({
    region,
    sections: [latest],
  })
  listSectionProducts.mockReset().mockResolvedValue([product])
  listBrandTiles.mockReset().mockResolvedValue([tile("b1"), tile("b2")])
  listShopTiles.mockReset().mockResolvedValue([tile("c1")])
  fetchFamilyCounts
    .mockReset()
    .mockResolvedValue({ ok: true, counts: { Woody: 3 } })
  content.statement = { text: "Scent is memory" }
  content.action = "https://x.test/f"
})
afterEach(cleanup)

const renderPage = async () => {
  const stream = await renderToReadableStream(<HomeSections countryCode="us" />)
  await stream.allReady
  const div = document.createElement("div")
  div.innerHTML = await new Response(stream).text()
  return div
}

// The first element of each section, in the order the page should show them.
const MARKERS: [string, (root: HTMLElement) => Element | null | undefined][] = [
  ["ribbon", (r) => r.querySelector('[data-testid="brand-ribbon"]')],
  ["families", (r) => r.querySelector('[data-testid="family-tile"]')],
  ["quiz", (r) => r.querySelector("a[href='/fragrance/finder']")],
  [
    "products",
    (r) =>
      Array.from(r.querySelectorAll("span")).find(
        (e) => e.textContent === "Oud"
      ),
  ],
  ["statement", (r) => r.querySelector("blockquote")],
  ["categories", (r) => r.querySelector("a[href='/categories/c1']")],
  [
    "brands",
    (r) =>
      Array.from(r.querySelectorAll("a[href='/categories/b1']")).find(
        (a) => !a.closest('[data-testid="brand-ribbon"]')
      ),
  ],
  ["newsletter", (r) => r.querySelector("form")],
]

const present = (root: HTMLElement) =>
  MARKERS.flatMap(([name, find]) => {
    const el = find(root)
    return el ? [{ name, el }] : []
  })

const names = (root: HTMLElement) =>
  present(root)
    .sort((a, b) =>
      a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING
        ? -1
        : 1
    )
    .map((x) => x.name)

describe("HomeSections", () => {
  it("renders every section in the editorial order", async () => {
    const root = await renderPage()
    expect(present(root).map((x) => x.name)).toEqual(MARKERS.map((m) => m[0]))
    expect(names(root)).toEqual(MARKERS.map((m) => m[0]))
  })

  it("drops every empty section and keeps the newsletter", async () => {
    getHomepageSections.mockResolvedValue(null)
    listBrandTiles.mockResolvedValue([])
    listShopTiles.mockResolvedValue([])
    fetchFamilyCounts.mockResolvedValue({ ok: true, counts: {} })
    content.statement = null
    const root = await renderPage()
    expect(names(root)).toEqual(["newsletter"])
    expect(root.querySelectorAll("h2")).toHaveLength(1)
    expect(root.querySelectorAll("span.h-px")).toHaveLength(1)
  })

  it("calls listBrandTiles once per render", async () => {
    await renderPage()
    expect(listBrandTiles).toHaveBeenCalledTimes(1)
  })

  it("keeps the other sections when the family lookup fails", async () => {
    fetchFamilyCounts.mockResolvedValue({ ok: false })
    expect(names(await renderPage())).toEqual([
      "ribbon",
      "products",
      "statement",
      "categories",
      "brands",
      "newsletter",
    ])
  })

  it("keeps the other sections when the family lookup rejects", async () => {
    fetchFamilyCounts.mockRejectedValue(new Error("down"))
    const found = names(await renderPage())
    expect(found).toContain("newsletter")
    expect(found).toContain("categories")
    expect(found).not.toContain("families")
  })

  it("keeps the other sections when the brand lookup throws", async () => {
    listBrandTiles.mockRejectedValue(new Error("down"))
    expect(names(await renderPage())).toEqual([
      "families",
      "quiz",
      "products",
      "statement",
      "categories",
      "newsletter",
    ])
  })

  it("does not break when the region lookup fails", async () => {
    getHomepageSections.mockResolvedValue(null)
    const found = names(await renderPage())
    expect(found).not.toContain("products")
    expect(found).toContain("newsletter")
  })
})

describe("ProductSections", () => {
  it("renders nothing and does not throw when the data layer fails", async () => {
    getHomepageSections.mockResolvedValue(null)
    await expect(ProductSections({ countryCode: "us" })).resolves.toBeNull()
  })

  it("renders one block per section in order", async () => {
    const bestSellers: ResolvedSection = {
      id: "best-sellers",
      title: "Best sellers",
      kind: "collection",
      collection: { id: "c0", handle: "best-sellers" },
    }
    getHomepageSections.mockResolvedValue({
      region,
      sections: [bestSellers, latest],
    })
    const el = (await ProductSections({
      countryCode: "us",
    })) as ReactElement<{ children: ReactElement[] }>
    expect(el.props.children.map((c) => c.key)).toEqual([
      "section:best-sellers",
      "section:new-arrivals",
    ])
  })
})

describe("SectionProducts", () => {
  it("renders a ProductSection with the section title", async () => {
    listSectionProducts.mockResolvedValue([product])
    const el = await SectionProducts({ section: latest, regionId: "reg_1" })
    const { container } = render(<>{el}</>)
    expect(container.querySelector("h2")?.textContent).toBe("New arrivals")
    expect(container.querySelector('a[href="/store"]')).not.toBeNull()
  })

  it("links collection sections to their collection page", async () => {
    listSectionProducts.mockResolvedValue([product])
    const section: ResolvedSection = {
      id: "mens",
      title: "Men's collection",
      kind: "collection",
      collection: { id: "c1", handle: "mens" },
    }
    const el = await SectionProducts({ section, regionId: "reg_1" })
    const { container } = render(<>{el}</>)
    expect(
      container.querySelector('a[href="/collections/mens"]')
    ).not.toBeNull()
  })

  it("renders nothing when the section has no products", async () => {
    listSectionProducts.mockResolvedValue([])
    const el = await SectionProducts({ section: latest, regionId: "reg_1" })
    const { container } = render(<>{el}</>)
    expect(container.querySelector("section")).toBeNull()
  })
})
