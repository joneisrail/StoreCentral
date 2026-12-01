// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, render, userEvent } from "../../../test/render"
import FragranceFinder, {
  FINDER_EMPTY_TEXT,
  FINDER_ERROR_TEXT,
  FINDER_PROMPT_TEXT,
} from "./finder"

type Query = {
  filters?: unknown
  search_options?: unknown
  pagination?: unknown
}
type Body = { queries: Query[] }

const h = vi.hoisted(() => ({
  bodies: [] as Body[],
  count: 3,
  notes: [] as { value: string; count: number }[],
  fail: false,
}))

// Real react-instantsearch, real routing-free state and the real Medusa
// adapter; only the network call is faked, and every request is recorded.
vi.mock("@lib/config", () => ({
  sdk: {
    client: {
      fetch: async (_path: string, init: { body: Body }) => {
        h.bodies.push(init.body)
        if (h.fail) {
          throw new Error("boom")
        }
        return {
          results: init.body.queries.map(() => ({
            hits:
              h.count > 0
                ? [{ id: "p1", handle: "one", title: "One", objectID: "p1" }]
                : [],
            metadata: { skip: 0, take: 12, count: h.count, query: "" },
            facets: {
              notes: { type: "value", values: h.notes },
              gender: { type: "value", values: [] },
            },
          })),
        }
      },
    },
  },
}))
vi.mock("@modules/store/components/store-hits/catalog-card", () => ({
  default: ({ hit }: { hit: { title: string } }) => <span>{hit.title}</span>,
}))
vi.mock("@modules/skeletons/templates/skeleton-product-grid", () => ({
  default: () => <div data-testid="skeleton" />,
}))
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}))

const queries = () => h.bodies.flatMap((b) => b.queries)
const filters = () => queries().map((q) => q.filters)
const $ = (testid: string) =>
  document.querySelector(`[data-testid=${testid}]`) as HTMLElement | null

const wait = (ms = 60) =>
  act(async () => {
    await new Promise((r) => setTimeout(r, ms))
  })

const mount = async (search = "") => {
  window.history.replaceState(null, "", `/us/fragrance/finder${search}`)
  render(<FragranceFinder currencyCode="usd" />)
  await wait()
}

const click = async (testid: string) => {
  await userEvent.click($(testid) as HTMLElement)
  await wait()
}

const woodyAndOud = {
  fragrance_family: { $in: ["Woody", "Oud"] },
}

beforeEach(() => {
  h.bodies.length = 0
  h.count = 3
  h.notes = []
  h.fail = false
})
afterEach(cleanup)

describe("FragranceFinder with no family", () => {
  it("shows the hub link and issues no product query", async () => {
    await mount()

    expect($("finder-prompt")?.textContent).toContain(FINDER_PROMPT_TEXT)
    expect(
      document.querySelector("a[href='/fragrance']")?.textContent
    ).toBeTruthy()
    expect(h.bodies).toHaveLength(0)
  })

  it("issues no query for gender, stock or notes alone, nor a hostile family", async () => {
    await mount("?gender=Men&stock=1&notes=Rose&family=%3Cscript%3E")
    expect(h.bodies).toHaveLength(0)
    expect($("finder-prompt")).not.toBeNull()
    expect(document.body.innerHTML).not.toContain("<script>")

    await click("finder-in-stock")
    expect(h.bodies).toHaveLength(0)
  })
})

describe("FragranceFinder requests", () => {
  it("selecting two families issues OR filters", async () => {
    await mount()
    await click("finder-family-woody")
    await click("finder-family-oud")

    const last = filters().at(-1)
    expect(last).toEqual(woodyAndOud)
    // every request that went out carried a family restriction
    for (const f of filters()) {
      expect(JSON.stringify(f)).toContain("fragrance_family")
    }
    expect($("finder-count")?.textContent).toBe("3 products")
  })

  it("issues exactly one search per selection", async () => {
    await mount()
    await click("finder-family-woody")
    expect(h.bodies).toHaveLength(1)
    h.bodies.length = 0
    await click("finder-family-oud")
    expect(h.bodies).toHaveLength(1)
    expect(filters().every((f) => f !== undefined)).toBe(true)
  })

  it("match all turns the family clause into AND", async () => {
    await mount("?family=woody,oud")
    h.bodies.length = 0
    const all = Array.from(
      document.querySelectorAll("[data-testid=finder-match] button")
    ).find((b) => b.textContent === "Match all") as HTMLElement
    await userEvent.click(all)
    await wait()

    expect(all.getAttribute("aria-pressed")).toBe("true")
    const last = filters().at(-1)
    expect(last).toEqual({
      $and: [
        { fragrance_family: { $eq: "Woody" } },
        { fragrance_family: { $eq: "Oud" } },
      ],
    })
    expect(window.location.search).toBe("?family=woody,oud&match=all")
  })

  it("combines gender, stock and notes with the family clause", async () => {
    h.notes = [{ value: "Rose", count: 2 }]
    await mount("?family=woody,oud&match=all&gender=Men,Women&stock=1&notes=Rose")
    const expected = {
      $and: [
        { fragrance_family: { $eq: "Woody" } },
        { fragrance_family: { $eq: "Oud" } },
        { gender: { $in: ["Men", "Women"] } },
        { in_stock: { $eq: true } },
        { notes: { $eq: "Rose" } },
      ],
    }
    expect(filters().length).toBeGreaterThan(0)
    for (const f of filters()) {
      expect(f).toEqual(expected)
    }
  })

  it("changing a toggle after mount re-queries with the new filter", async () => {
    await mount("?family=woody")
    h.bodies.length = 0
    await click("finder-in-stock")
    expect(filters().length).toBeGreaterThan(0)
    for (const f of filters()) {
      expect(f).toEqual({
        $and: [
          { fragrance_family: { $eq: "Woody" } },
          { in_stock: { $eq: true } },
        ],
      })
    }
    expect(window.location.search).toBe("?family=woody&stock=1")
  })

  it("goes back to the first page when a preference changes", async () => {
    h.count = 30
    await mount("?family=woody")
    await userEvent.click(document.querySelector("[aria-label='Page 2']") as HTMLElement)
    await wait()
    expect((queries().at(-1)?.pagination as { skip: number }).skip).toBe(12)
    for (const f of filters()) {
      expect(f).toEqual({ fragrance_family: { $eq: "Woody" } })
    }

    h.bodies.length = 0
    await click("finder-in-stock")
    expect(h.bodies).toHaveLength(1)
    expect((queries().at(-1)?.pagination as { skip: number }).skip).toBe(0)
    for (const f of filters()) {
      expect(f).toEqual({
        $and: [
          { fragrance_family: { $eq: "Woody" } },
          { in_stock: { $eq: true } },
        ],
      })
    }
  })

  it("deselecting the last family stops querying and restores the prompt", async () => {
    await mount("?family=woody")
    h.bodies.length = 0
    await click("finder-family-woody")

    expect(h.bodies).toHaveLength(0)
    expect($("finder-prompt")).not.toBeNull()
    expect(window.location.search).toBe("")
  })
})

describe("FragranceFinder states", () => {
  it("shows the zero-match text without widening", async () => {
    h.count = 0
    await mount("?family=woody,oud&match=all")

    expect($("finder-empty")?.textContent).toBe(FINDER_EMPTY_TEXT)
    expect(FINDER_EMPTY_TEXT).toBe(
      "No products match all of these preferences. Try removing one."
    )
    for (const f of filters()) {
      expect(JSON.stringify(f)).toContain("fragrance_family")
    }
  })

  it("shows the fixed failure text", async () => {
    h.fail = true
    await mount("?family=woody")

    expect($("finder-error")?.textContent).toBe(FINDER_ERROR_TEXT)
    // the failure text is announced by the same live region as the count
    expect($("finder-error")?.getAttribute("role")).toBe("status")
    expect(FINDER_ERROR_TEXT).toBe(
      "We couldn't load products right now. Please try again."
    )
    expect($("finder-error")?.textContent).not.toContain("boom")
  })

  it("keeps a selected note visible, pressed and untickable at zero hits", async () => {
    h.count = 0
    await mount("?family=woody&notes=Rose")
    expect($("finder-empty")?.textContent).toBe(FINDER_EMPTY_TEXT)
    const group = $("finder-notes")
    expect(group).not.toBeNull()
    const rose = Array.from(group!.querySelectorAll("button")).find(
      (b) => b.textContent === "Rose"
    ) as HTMLElement
    expect(rose.getAttribute("aria-pressed")).toBe("true")
    for (const f of filters()) {
      expect(f).toEqual({
        $and: [
          { fragrance_family: { $eq: "Woody" } },
          { notes: { $eq: "Rose" } },
        ],
      })
    }

    h.bodies.length = 0
    await userEvent.click(rose)
    await wait()
    expect(window.location.search).toBe("?family=woody")
    expect(filters().length).toBeGreaterThan(0)
    for (const f of filters()) {
      expect(f).toEqual({ fragrance_family: { $eq: "Woody" } })
    }
    // the clicked chip is gone with no facet; focus moved to the group
    expect($("finder-notes")).toBeNull()
  })

  it("moves focus to the notes group when a ticked chip unmounts", async () => {
    h.count = 0
    await mount("?family=woody&notes=Rose,Amber")
    const group = $("finder-notes") as HTMLElement
    const rose = Array.from(group.querySelectorAll("button")).find(
      (b) => b.textContent === "Rose"
    ) as HTMLElement
    rose.focus()
    await userEvent.click(rose)
    await wait()
    expect($("finder-notes")).toBe(group)
    expect(document.activeElement).toBe(group)
  })

  it("never offers a facet note that cannot round-trip through the URL", async () => {
    h.notes = [
      { value: "Rose", count: 2 },
      { value: "Sandalwood, Mysore", count: 1 },
    ]
    await mount("?family=woody")
    expect($("finder-notes")?.textContent).toContain("Rose")
    expect($("finder-notes")?.textContent).not.toContain("Mysore")
  })

  it("renders no notes group with no notes selected and an empty facet", async () => {
    await mount("?family=woody")
    expect($("finder-notes")).toBeNull()
  })

  it("keeps one live region mounted across a search and in every state", async () => {
    await mount("?family=woody")
    const region = document.querySelector("[role=status]") as HTMLElement
    expect(region.textContent).toBe("3 products")
    expect(document.querySelectorAll("[role=status]")).toHaveLength(1)

    h.count = 0
    await click("finder-in-stock")
    expect(document.querySelector("[role=status]")).toBe(region)
    expect(region.textContent).toBe(FINDER_EMPTY_TEXT)
  })

  it("offers the notes group only when the facet has values", async () => {
    await mount("?family=woody")
    expect($("finder-notes")).toBeNull()
    cleanup()

    h.notes = [
      { value: "Rose", count: 2 },
      { value: "Amber", count: 1 },
    ]
    await mount("?family=woody")
    expect($("finder-notes")).not.toBeNull()
    expect($("finder-notes")?.textContent).toContain("Rose")
    expect($("finder-notes")?.textContent).toContain("Amber")

    h.bodies.length = 0
    const rose = Array.from(
      $("finder-notes")!.querySelectorAll("button")
    ).find((b) => b.textContent === "Rose") as HTMLElement
    await userEvent.click(rose)
    await wait()
    expect(rose.getAttribute("aria-pressed")).toBe("true")
    expect(filters().length).toBeGreaterThan(0)
    for (const f of filters()) {
      expect(f).toEqual({
        $and: [
          { fragrance_family: { $eq: "Woody" } },
          { notes: { $eq: "Rose" } },
        ],
      })
    }
    expect(window.location.search).toBe("?family=woody&notes=Rose")
  })
})

describe("FragranceFinder URL state", () => {
  it("restores the selection on reload", async () => {
    await mount("?family=oud,woody&gender=Unisex")

    expect($("finder-family-oud")?.getAttribute("aria-pressed")).toBe("true")
    expect($("finder-family-woody")?.getAttribute("aria-pressed")).toBe("true")
    expect($("finder-family-fresh")?.getAttribute("aria-pressed")).toBe("false")
    expect(JSON.stringify(filters().at(-1))).toContain('"Unisex"')
  })

  it("replaces rather than pushes on toggles, so Back leaves the finder", async () => {
    await mount()
    const before = window.history.length
    await click("finder-family-woody")
    await click("finder-family-oud")
    await click("finder-in-stock")
    expect(window.history.length).toBe(before)
    expect(window.location.search).toBe("?family=woody,oud&stock=1")
  })

  it("follows back and forward across real navigations", async () => {
    await mount("?family=woody")
    // A real navigation to another selection (e.g. a shared link), then
    // Back and Forward between the two entries.
    window.history.pushState(null, "", "/us/fragrance/finder?family=oud")
    await act(async () => {
      window.dispatchEvent(new PopStateEvent("popstate"))
      await new Promise((r) => setTimeout(r, 80))
    })
    expect($("finder-family-oud")?.getAttribute("aria-pressed")).toBe("true")
    expect(filters().at(-1)).toEqual({ fragrance_family: { $eq: "Oud" } })

    await act(async () => {
      window.history.back()
      await new Promise((r) => setTimeout(r, 80))
    })
    expect($("finder-family-oud")?.getAttribute("aria-pressed")).toBe("false")
    expect($("finder-family-woody")?.getAttribute("aria-pressed")).toBe("true")
    expect(filters().at(-1)).toEqual({ fragrance_family: { $eq: "Woody" } })

    await act(async () => {
      window.history.forward()
      await new Promise((r) => setTimeout(r, 80))
    })
    expect($("finder-family-oud")?.getAttribute("aria-pressed")).toBe("true")
    expect(filters().at(-1)).toEqual({ fragrance_family: { $eq: "Oud" } })
  })

  it("lets a hostile note without a family issue no request", async () => {
    await mount("?notes=fragrance_family:x")
    expect(h.bodies).toHaveLength(0)
    expect($("finder-prompt")).not.toBeNull()
  })

  it("never requests anything outside the vocabulary", async () => {
    await mount(
      "?family=woody,,;oud,%3Cscript%3Ealert(1)%3C/script%3E,admin&family=fresh" +
        "&gender=Kids&notes=" +
        "x".repeat(500)
    )
    const text = JSON.stringify(filters())

    expect(text).toContain("Woody")
    expect(text).not.toContain("script")
    expect(text).not.toContain("Fresh")
    expect(text).not.toContain("Kids")
    expect(text).not.toContain("x".repeat(61))
    expect(document.body.innerHTML).not.toContain("<script")
  })
})

describe("FragranceFinder accessibility", () => {
  it("renders a pressable 44px chip per vocabulary family and nothing else", async () => {
    await mount()
    const chips = Array.from(
      $("finder-families")!.querySelectorAll("button")
    ) as HTMLElement[]

    expect(chips.map((c) => c.textContent)).toEqual([
      "Fresh",
      "Woody",
      "Oriental",
      "Floral",
      "Citrus",
      "Sweet",
      "Gourmand",
      "Aquatic",
      "Aromatic",
      "Spicy",
      "Oud",
      "Vanilla",
    ])
    for (const chip of chips) {
      expect(chip.getAttribute("aria-pressed")).toBe("false")
      expect(chip.className).toContain("min-h-[44px]")
      expect(chip.className).toContain("min-w-[44px]")
    }
    const genders = Array.from(
      $("finder-genders")!.querySelectorAll("button")
    ).map((b) => b.textContent)
    expect(genders).toEqual(["Men", "Women", "Unisex"])
    expect($("finder-in-stock")).not.toBeNull()
  })

  it("keeps the form mounted (and focus) when the first family is chosen", async () => {
    await mount()
    const woody = $("finder-family-woody") as HTMLElement
    woody.focus()
    await userEvent.click(woody)
    await wait()

    expect($("finder-family-woody")).toBe(woody)
    expect(document.activeElement).toBe(woody)
  })
})
