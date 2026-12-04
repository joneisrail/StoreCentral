// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import { act, cleanup, render } from "../../../../test/render"

vi.mock("server-only", () => ({}))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
  usePathname: () => "/",
}))

vi.mock("@medusajs/icons", () => ({
  ArrowRightMini: () => <svg data-icon="arrow" />,
  Heart: () => <svg data-icon="heart" />,
  User: () => <svg data-icon="user" />,
}))

import SideMenu from "./index"
import type { NavModel } from "@lib/util/nav-model"

const emptyModel: NavModel = {
  primary: [
    { label: "Shop", href: "/store" },
    { label: "Fragrance", href: "/fragrance" },
    {
      label: "New Arrivals",
      href: "/store?sortBy=product/sort/created_at:desc",
    },
  ],
  shopCategories: [],
  brandGroups: [],
  brandsHref: "/store",
}

const fullModel: NavModel = {
  ...emptyModel,
  shopCategories: [
    {
      label: "Men",
      href: "/categories/men",
      children: [{ label: "Oud", href: "/categories/oud" }],
    },
    { label: "Women", href: "/categories/women", children: [] },
  ],
  brandsHref: "/categories/brands",
}

const open = async () => {
  const button = document.querySelector(
    '[data-testid="nav-menu-button"]'
  ) as HTMLButtonElement
  await act(async () => {
    button.click()
    await new Promise((r) => setTimeout(r, 150))
  })
}

const hrefOf = (id: string) =>
  document.querySelector(`[data-testid="${id}"]`)?.getAttribute("href")

beforeAll(() => {
  class RO {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  ;(globalThis as unknown as { ResizeObserver?: unknown }).ResizeObserver ??= RO
  ;(
    Element.prototype as unknown as { getAnimations?: unknown }
  ).getAnimations ??= () => []
  window.matchMedia ??= ((q: string) => ({
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
  window.scrollTo = (() => {}) as typeof window.scrollTo
})

afterEach(cleanup)

describe("side menu", () => {
  it("renders the storeName prop in the copyright line", async () => {
    render(
      <SideMenu
        locales={null}
        currentLocale={null}
        storeName="Maison Test"
        model={emptyModel}
      />
    )
    const button = document.querySelector(
      '[data-testid="nav-menu-button"]'
    ) as HTMLButtonElement
    await act(async () => {
      button.click()
      await new Promise((r) => setTimeout(r, 150))
    })
    expect(document.body.textContent).toContain("Maison Test")
    expect(document.body.textContent).not.toContain("Store. All rights")
  })

  it("links Fragrance to /fragrance", async () => {
    render(
      <SideMenu
        locales={null}
        currentLocale={null}
        storeName="Maison Test"
        model={emptyModel}
      />
    )
    const button = document.querySelector(
      '[data-testid="nav-menu-button"]'
    ) as HTMLButtonElement
    await act(async () => {
      button.click()
      await new Promise((r) => setTimeout(r, 150))
    })
    const link = document.querySelector('[data-testid="fragrance-link"]')
    expect(link?.textContent).toBe("Fragrance")
    expect(link?.getAttribute("href")).toMatch(/\/fragrance$/)
  })

  it("uses an icon trigger labelled Menu", () => {
    render(
      <SideMenu
        locales={null}
        currentLocale={null}
        storeName="M"
        model={emptyModel}
      />
    )
    const button = document.querySelector('[data-testid="nav-menu-button"]')
    expect(button?.getAttribute("aria-label")).toBe("Menu")
    expect(button?.textContent).toBe("")
    expect(button?.getAttribute("aria-haspopup")).toBe("dialog")
  })

  it("lists the model primary links with their hrefs", async () => {
    render(
      <SideMenu
        locales={null}
        currentLocale={null}
        storeName="M"
        model={fullModel}
      />
    )
    await open()
    expect(hrefOf("home-link")).toMatch(/\/$/)
    expect(hrefOf("fragrance-link")).toMatch(/\/fragrance$/)
    expect(hrefOf("new-arrivals-link")).toContain(
      "sortBy=product/sort/created_at:desc"
    )
    expect(hrefOf("account-link")).toMatch(/\/account$/)
    expect(hrefOf("cart-link")).toMatch(/\/cart$/)
    expect(hrefOf("wishlist-link")).toMatch(/\/account\/wishlist$/)
  })

  it("expands the Shop disclosure to categories and brands", async () => {
    render(
      <SideMenu
        locales={null}
        currentLocale={null}
        storeName="M"
        model={fullModel}
      />
    )
    await open()
    const toggle = document.querySelector(
      '[data-testid="store-link"]'
    ) as HTMLButtonElement
    expect(toggle.tagName).toBe("BUTTON")
    expect(toggle.getAttribute("aria-expanded")).toBe("false")
    const panelId = toggle.getAttribute("aria-controls") as string
    expect(document.getElementById(panelId)).not.toBeNull()
    expect(hrefOf("shop-category-men")).toBeUndefined()
    await act(async () => {
      toggle.click()
    })
    expect(toggle.getAttribute("aria-expanded")).toBe("true")
    expect(hrefOf("shop-all-link")).toMatch(/\/store$/)
    expect(hrefOf("shop-category-men")).toMatch(/\/categories\/men$/)
    expect(hrefOf("shop-category-oud")).toMatch(/\/categories\/oud$/)
    expect(hrefOf("shop-category-women")).toMatch(/\/categories\/women$/)
    expect(hrefOf("brands-link")).toMatch(/\/categories\/brands$/)
    await act(async () => {
      toggle.click()
    })
    expect(toggle.getAttribute("aria-expanded")).toBe("false")
  })

  it("hides the collapsed Shop list with display none and resets on close", async () => {
    render(
      <SideMenu
        locales={null}
        currentLocale={null}
        storeName="M"
        model={fullModel}
      />
    )
    await open()
    const toggle = () =>
      document.querySelector('[data-testid="store-link"]') as HTMLButtonElement
    const panel = () =>
      document.getElementById(toggle().getAttribute("aria-controls") as string)!
    expect(panel().className).toContain("hidden")
    expect(panel().className).not.toMatch(/(^|\s)flex(\s|$)/)
    await act(async () => {
      toggle().click()
    })
    expect(panel().className).toMatch(/(^|\s)flex(\s|$)/)
    expect(panel().className).not.toMatch(/(^|\s)hidden(\s|$)/)
    // choosing a link closes the drawer; reopening shows Shop collapsed again
    await act(async () => {
      ;(
        document.querySelector('[data-testid="shop-all-link"]') as HTMLElement
      ).click()
      await new Promise((r) => setTimeout(r, 400))
    })
    await open()
    expect(toggle().getAttribute("aria-expanded")).toBe("false")
  })

  it("shows only the fixed links for an empty model", async () => {
    render(
      <SideMenu
        locales={null}
        currentLocale={null}
        storeName="M"
        model={emptyModel}
      />
    )
    await open()
    const shop = document.querySelector('[data-testid="store-link"]')
    expect(shop?.tagName).toBe("A")
    expect(shop?.getAttribute("href")).toMatch(/\/store$/)
    expect(document.querySelector('[data-testid="brands-link"]')).toBeNull()
    expect(document.querySelector('[data-testid="shop-all-link"]')).toBeNull()
  })
})
