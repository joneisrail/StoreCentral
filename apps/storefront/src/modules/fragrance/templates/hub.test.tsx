// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../test/render"

vi.mock("server-only", () => ({}))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
  usePathname: () => "/",
}))

import fixture from "../../../__fixtures__/fragrance-families.json"
import FragranceHub from "./hub"

afterEach(cleanup)

describe("fragrance hub", () => {
  it("renders twelve tiles in order with real count text", () => {
    const { container } = render(<FragranceHub counts={{ Fresh: 4, Woody: 1 }} />)
    const tiles = Array.from(container.querySelectorAll("[data-testid='family-tile']"))
    expect(tiles).toHaveLength(12)
    expect(tiles.map((t) => t.querySelector("[data-testid='family-label']")?.textContent)).toEqual(
      fixture.map((f) => f.label)
    )
    expect(tiles[0].textContent).toContain("4 products")
    expect(tiles[1].textContent).toContain("1 product")
    expect(tiles[1].textContent).not.toContain("1 products")
    expect(tiles[2].textContent).toContain("No products tagged yet")
    expect(tiles[2].textContent).not.toMatch(/\d/)
    tiles.forEach((t, i) => {
      expect(t.tagName).toBe("A")
      expect(t.getAttribute("href")).toContain(`/fragrance/${fixture[i].slug}`)
    })
  })

  it("shows the fixed retry line and no counts when counts is null", () => {
    const { container } = render(<FragranceHub counts={null} />)
    expect(container.textContent).toContain(
      "We couldn't load products right now. Please try again."
    )
    expect(container.querySelectorAll("[data-testid='family-tile']")).toHaveLength(12)
    expect(container.textContent).not.toMatch(/products?\b.*tagged|\d+ products?/)
    expect(container.querySelector("[data-testid='family-count']")).toBeNull()
  })

  it("links to the finder and has the page heading", () => {
    const { container } = render(<FragranceHub counts={{}} />)
    expect(container.querySelector("a[href$='/fragrance/finder']")).not.toBeNull()
    expect(container.querySelector("h1")?.textContent).toBe("Fragrance families")
  })

  it("carries no copy beyond heading, labels, count text and links", () => {
    const { container } = render(<FragranceHub counts={{}} />)
    const expected =
      "Fragrance families" +
      fixture.map((f) => f.label + "No products tagged yet").join("") +
      "Find your fragrance"
    expect(container.textContent).toBe(expected)
  })
})
