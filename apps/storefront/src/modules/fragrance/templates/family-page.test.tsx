// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render } from "../../../test/render"

vi.mock("server-only", () => ({}))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
  usePathname: () => "/",
}))
const storeProps = vi.hoisted(() => ({ calls: [] as Record<string, unknown>[] }))
vi.mock("@modules/store/templates", () => ({
  default: (props: Record<string, unknown>) => {
    storeProps.calls.push(props)
    return <h1 data-testid="store-page-title">{String(props.heading)}</h1>
  },
}))

import FamilyPage, { emptyFamilyText } from "./family-page"

afterEach(() => {
  cleanup()
  storeProps.calls.length = 0
})

const woody = { slug: "woody", label: "Woody" }

describe("FamilyPage", () => {
  it("locks the store listing to the family label", () => {
    const { container } = render(
      <FamilyPage family={woody} counts={{ Woody: 2 }} currencyCode="usd" initialView="grid" />
    )
    expect(storeProps.calls[0]).toMatchObject({
      currencyCode: "usd",
      initialView: "grid",
      heading: "Woody",
      lockedFilter: { attribute: "fragrance_family", value: "Woody" },
    })
    expect(container.querySelector("h1")?.textContent).toBe("Woody")
  })

  it("passes a label with a quote, backslash and space through verbatim", () => {
    const odd = { slug: "odd", label: 'a"b\\c d' }
    render(<FamilyPage family={odd} counts={null} currencyCode="usd" />)
    expect(storeProps.calls[0].lockedFilter).toEqual({
      attribute: "fragrance_family",
      value: 'a"b\\c d',
    })
  })

  it("still renders the listing when counts are unavailable", () => {
    const { container } = render(
      <FamilyPage family={woody} counts={null} currencyCode="usd" />
    )
    expect(storeProps.calls).toHaveLength(1)
    expect(container.textContent).not.toContain("No products are tagged")
  })

  it("shows the empty state instead of the listing when the count is zero or absent", () => {
    for (const counts of [{ Woody: 0 }, {}, { Oud: 3 }] as Record<string, number>[]) {
      cleanup()
      const { container } = render(
        <FamilyPage family={woody} counts={counts} currencyCode="usd" />
      )
      expect(storeProps.calls).toHaveLength(0)
      expect(container.querySelector("h1")?.textContent).toBe("Woody")
      expect(container.querySelector("h1")?.className).toContain("font-serif")
      expect(container.textContent).toContain("No products are tagged Woody yet.")
      expect(
        container.querySelector("a[href$='/fragrance']")?.textContent
      ).toBeTruthy()
      expect(container.querySelector("a[href$='/store']")).not.toBeNull()
    }
  })

  it("carries no copy beyond the heading, empty text and two links", () => {
    const { container } = render(
      <FamilyPage family={woody} counts={{}} currencyCode="usd" />
    )
    const links = Array.from(container.querySelectorAll("a")).map((a) => a.textContent)
    expect(container.textContent).toBe(
      "Woody" + emptyFamilyText("Woody") + links.join("")
    )
    expect(emptyFamilyText("Woody")).toBe("No products are tagged Woody yet.")
  })
})
