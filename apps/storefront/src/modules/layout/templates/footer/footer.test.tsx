// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

let categoriesImpl: () => Promise<unknown> = async () => []
let collectionsImpl: () => Promise<unknown> = async () => ({ collections: [] })
let countsImpl: () => Promise<unknown> = async () => ({ ok: false })

vi.mock("@lib/data/categories", () => ({ listCategories: () => categoriesImpl() }))
vi.mock("@lib/data/collections", () => ({
  listCollections: () => collectionsImpl(),
}))
vi.mock("@lib/data/fragrance-counts", () => ({
  fetchFamilyCounts: () => countsImpl(),
}))
vi.mock("next/image", () => ({
  default: ({ src, alt, priority: _p, ...rest }: Record<string, unknown>) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src as string} alt={alt as string} {...rest} />
  ),
}))
vi.mock("@lib/util/store-name", () => ({ getStoreName: () => "Store" }))
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({
    children,
    href,
    ...rest
  }: {
    children: React.ReactNode
    href: string
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

import * as footerContentModule from "@lib/content/footer"
import { buildNavModel } from "@lib/util/nav-model"
import Footer from "./index"

const brands = {
  id: "b",
  name: "Brands",
  handle: "brands",
  parent_category: null,
  category_children: [{ id: "c", name: "Chanel", handle: "chanel" }],
}

const doc = async () =>
  new DOMParser().parseFromString(
    renderToStaticMarkup(await Footer()),
    "text/html"
  )

const hrefs = (d: Document, testId: string) =>
  Array.from(d.querySelectorAll(`[data-testid="${testId}"] a`)).map((a) =>
    a.getAttribute("href")
  )

beforeEach(() => {
  categoriesImpl = async () => []
  collectionsImpl = async () => ({ collections: [] })
  countsImpl = async () => ({ ok: false })
})

describe("Footer", () => {
  it("renders exactly one data-site-footer element", async () => {
    expect((await doc()).querySelectorAll("[data-site-footer]")).toHaveLength(1)
  })

  it("renders the Shop, Fragrance and Account columns with real routes", async () => {
    const d = await doc()
    const arrivals = buildNavModel([]).primary.find(
      (l) => l.label === "New Arrivals"
    )!.href
    expect(hrefs(d, "footer-shop")).toEqual(["/store", arrivals])
    expect(hrefs(d, "footer-fragrance")).toEqual([
      "/fragrance",
      "/fragrance/finder",
    ])
    expect(hrefs(d, "footer-account")).toEqual([
      "/account",
      "/account/orders",
      "/account/wishlist",
      "/cart",
    ])
  })

  it("adds the Brands link only when a brands category exists", async () => {
    expect(hrefs(await doc(), "footer-shop")).not.toContain("/categories/brands")
    categoriesImpl = async () => [brands]
    expect(hrefs(await doc(), "footer-shop")).toContain("/categories/brands")
  })

  it("renders no empty Categories or Collections heading", async () => {
    categoriesImpl = async () => [brands]
    const d = await doc()
    expect(d.querySelector('[data-testid="footer-categories"]')).toBeNull()
    expect(d.querySelector('[data-testid="footer-collections"]')).toBeNull()
    expect(d.body.textContent).not.toMatch(/Categories|Collections/)
  })

  it("renders Categories and Collections when present", async () => {
    categoriesImpl = async () => [
      { id: "m", name: "Men", handle: "men", parent_category: null, category_children: [] },
    ]
    collectionsImpl = async () => ({
      collections: [{ id: "k", title: "Oud Edit", handle: "oud-edit" }],
    })
    const d = await doc()
    expect(hrefs(d, "footer-categories")).toEqual(["/categories/men"])
    expect(hrefs(d, "footer-collections")).toEqual(["/collections/oud-edit"])
    expect(d.body.textContent).toContain("Categories")
    expect(d.body.textContent).toContain("Collections")
  })

  it("lists at most six families that have products", async () => {
    countsImpl = async () => ({
      ok: true,
      counts: { Woody: 3, Floral: 2, Oud: 1, Fresh: 1, Citrus: 1, Sweet: 1, Spicy: 4, Vanilla: 5 },
    })
    const list = hrefs(await doc(), "footer-fragrance")
    expect(list.slice(0, 2)).toEqual(["/fragrance", "/fragrance/finder"])
    expect(list).toHaveLength(8)
    expect(list).toContain("/fragrance/woody")
    expect(list).not.toContain("/fragrance/aquatic")
  })

  it("hides family links when counts fail or are empty", async () => {
    countsImpl = async () => ({ ok: false })
    expect(hrefs(await doc(), "footer-fragrance")).toHaveLength(2)
    countsImpl = async () => ({ ok: true, counts: {} })
    expect(hrefs(await doc(), "footer-fragrance")).toHaveLength(2)
  })

  it("keeps the store name as hidden text on the logo link", async () => {
    const link = (await doc()).querySelector('[data-testid="footer-store-link"]')
    expect(link?.querySelector("img")?.getAttribute("alt")).toBe("")
    expect(link?.querySelector(".sr-only")?.textContent).toBe("Store")
  })

  it("renders the trust line above the link columns", async () => {
    const d = await doc()
    const items = Array.from(
      d.querySelectorAll('[data-testid="footer-trust"] li')
    ).map((li) => li.textContent)
    expect(items).toEqual([
      "100% Authentic Fragrances",
      "Multiple International Brands",
      "Secure Payments",
      "Fast Delivery",
    ])
  })

  it("renders no trust line when the list is empty", async () => {
    const original = [...footerContentModule.footerContent.trustItems]
    footerContentModule.footerContent.trustItems.length = 0
    try {
      expect((await doc()).querySelector('[data-testid="footer-trust"]')).toBeNull()
    } finally {
      footerContentModule.footerContent.trustItems.push(...original)
    }
  })
})
