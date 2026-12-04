// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"

import type { NavModel } from "@lib/util/nav-model"

import { act, cleanup, render, userEvent } from "../../../../test/render"
import MegaMenu from "./index"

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

const primary = [
  { label: "Shop", href: "/store" },
  { label: "Fragrance", href: "/fragrance" },
  { label: "New Arrivals", href: "/store?sortBy=x" },
]

const full: NavModel = {
  primary,
  shopCategories: [
    {
      label: "Women",
      href: "/categories/women",
      children: [{ label: "Eau de Parfum", href: "/categories/women-edp" }],
    },
  ],
  brandGroups: [
    { letter: "A", brands: [{ label: "Armaf", href: "/categories/armaf" }] },
    { letter: "L", brands: [{ label: "Lattafa", href: "/categories/lattafa" }] },
  ],
  brandsHref: "/categories/brands",
}

const empty: NavModel = {
  primary,
  shopCategories: [],
  brandGroups: [],
  brandsHref: "/store",
}

const trigger = () =>
  document.querySelector(
    '[data-testid="mega-menu-trigger"]'
  ) as HTMLButtonElement | null
const panel = () => document.querySelector('[data-testid="mega-menu-panel"]')
const hrefs = () =>
  Array.from(panel()!.querySelectorAll("a")).map((a) => a.getAttribute("href"))

afterEach(() => cleanup())

describe("MegaMenu", () => {
  it("renders Shop as a plain link when there is no panel content", () => {
    render(<MegaMenu model={empty} />)
    expect(trigger()).toBeNull()
    const shop = Array.from(document.querySelectorAll("a")).find(
      (a) => a.textContent === "Shop"
    )
    expect(shop?.getAttribute("href")).toBe("/store")
    expect(document.querySelector('nav[aria-label="Primary"]')).not.toBeNull()
  })

  it("renders the primary links in the model order", () => {
    render(<MegaMenu model={empty} />)
    const labels = Array.from(
      document.querySelectorAll('nav[aria-label="Primary"] li')
    ).map((li) => li.textContent)
    expect(labels).toEqual(["Shop", "Fragrance", "New Arrivals"])
  })

  it("starts closed and opens on click with the model hrefs", async () => {
    render(<MegaMenu model={full} />)
    expect(trigger()!.getAttribute("aria-expanded")).toBe("false")
    expect(panel()).toBeNull()
    await userEvent.click(trigger()!)
    expect(trigger()!.getAttribute("aria-expanded")).toBe("true")
    expect(trigger()!.getAttribute("aria-controls")).toBe(panel()!.id)
    expect(hrefs()).toEqual([
      "/store",
      "/categories/women",
      "/categories/women-edp",
      "/categories/armaf",
      "/categories/lattafa",
      "/categories/brands",
    ])
    expect(panel()!.textContent).toContain("Shop all")
    expect(panel()!.textContent).toContain("All brands")
  })

  it("omits the shop column and puts Shop all above the brands without categories", async () => {
    render(<MegaMenu model={{ ...full, shopCategories: [] }} />)
    await userEvent.click(trigger()!)
    expect(hrefs()).toEqual([
      "/store",
      "/categories/armaf",
      "/categories/lattafa",
      "/categories/brands",
    ])
    const grid = panel()!.firstElementChild as HTMLElement
    expect(grid.className).not.toContain("grid-cols")
    expect(grid.children).toHaveLength(1)
  })

  it("uses no responsive prefixes inside the panel", async () => {
    render(<MegaMenu model={full} />)
    await userEvent.click(trigger()!)
    expect(panel()!.innerHTML).not.toMatch(/(sm|md|lg):/)
  })

  it("opens with Enter", async () => {
    render(<MegaMenu model={full} />)
    trigger()!.focus()
    await userEvent.keyboard("{Enter}")
    expect(panel()).not.toBeNull()
  })

  it("closes on Escape and returns focus to the trigger", async () => {
    render(<MegaMenu model={full} />)
    await userEvent.click(trigger()!)
    ;(panel()!.querySelector("a") as HTMLElement).focus()
    await userEvent.keyboard("{Escape}")
    expect(panel()).toBeNull()
    expect(document.activeElement).toBe(trigger())
  })

  it("closes when focus leaves the nav", async () => {
    render(
      <>
        <MegaMenu model={full} />
        <button type="button">after</button>
      </>
    )
    await userEvent.click(trigger()!)
    const links = Array.from(document.querySelectorAll("nav a")) as HTMLElement[]
    links[links.length - 1].focus()
    await userEvent.tab()
    expect(panel()).toBeNull()
  })

  it("closes on outside pointerdown", async () => {
    render(<MegaMenu model={full} />)
    await userEvent.click(trigger()!)
    await userEvent.click(document.body)
    expect(panel()).toBeNull()
  })

  it("closes when a link is clicked", async () => {
    render(<MegaMenu model={full} />)
    await userEvent.click(trigger()!)
    const link = panel()!.querySelector('a[href="/categories/armaf"]')!
    link.addEventListener("click", (e) => e.preventDefault())
    await userEvent.click(link)
    expect(panel()).toBeNull()
  })

  it("opens on hover and closes on mouse leave", async () => {
    render(<MegaMenu model={full} />)
    const item = trigger()!.parentElement as HTMLElement
    await userEvent.hover(item)
    expect(panel()).not.toBeNull()
    await userEvent.unhover(item)
    await act(async () => {
      await new Promise((r) => setTimeout(r, 200))
    })
    expect(panel()).toBeNull()
  })

  it("keeps a hover-opened panel open on the first click, closes on the second", async () => {
    render(<MegaMenu model={full} />)
    await userEvent.hover(trigger()!.parentElement as HTMLElement)
    await userEvent.click(trigger()!)
    expect(panel()).not.toBeNull()
    await userEvent.click(trigger()!)
    expect(panel()).toBeNull()
  })

  it("toggles with Enter and Space from the keyboard", async () => {
    render(<MegaMenu model={full} />)
    trigger()!.focus()
    await userEvent.keyboard("{Enter}")
    expect(panel()).not.toBeNull()
    await userEvent.keyboard("{Enter}")
    expect(panel()).toBeNull()
    await userEvent.keyboard(" ")
    expect(panel()).not.toBeNull()
    await userEvent.keyboard(" ")
    expect(panel()).toBeNull()
  })

  it("Escape closes a hover-opened panel when focus is outside the nav", async () => {
    render(
      <>
        <MegaMenu model={full} />
        <button type="button" data-testid="other">
          other
        </button>
      </>
    )
    const other = document.querySelector('[data-testid="other"]') as HTMLElement
    other.focus()
    await userEvent.hover(trigger()!.parentElement as HTMLElement)
    expect(panel()).not.toBeNull()
    await userEvent.keyboard("{Escape}")
    expect(panel()).toBeNull()
    expect(document.activeElement).toBe(other)
  })

  it("keeps the panel on a blur with no related target while the pointer is in the nav", async () => {
    render(<MegaMenu model={full} />)
    await userEvent.hover(trigger()!.parentElement as HTMLElement)
    trigger()!.focus()
    trigger()!.blur()
    expect(panel()).not.toBeNull()
  })

  it("hover does not steal or trap keyboard focus", async () => {
    render(<MegaMenu model={full} />)
    const item = trigger()!.parentElement as HTMLElement
    trigger()!.focus()
    await userEvent.hover(item)
    expect(document.activeElement).toBe(trigger())
    await act(async () => {})
    await userEvent.unhover(item)
    await act(async () => {
      await new Promise((r) => setTimeout(r, 200))
    })
    expect(panel()).toBeNull()
    expect(document.activeElement).toBe(trigger())
  })
})
