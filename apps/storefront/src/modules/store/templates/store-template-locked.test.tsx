// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, render } from "../../../test/render"
import StoreTemplate from "./index"

type Body = { queries: { filters?: unknown; search_options?: unknown }[] }
const bodies = vi.hoisted(() => [] as Body[])

// Real react-instantsearch, real routing and the real Medusa adapter; only the
// network call is faked, and every request is recorded.
vi.mock("@lib/config", () => ({
  sdk: {
    client: {
      fetch: async (_path: string, init: { body: Body }) => {
        bodies.push(init.body)
        return {
          results: init.body.queries.map(() => ({
            hits: [],
            metadata: { skip: 0, take: 12, count: 3, query: "" },
            facets: {
              fragrance_family: {
                type: "value",
                values: [
                  { value: "Woody", count: 3 },
                  { value: "Oud", count: 2 },
                ],
              },
              brand: { type: "value", values: [{ value: "Lattafa", count: 3 }] },
            },
          })),
        }
      },
    },
  },
}))
// The icon package ships its own React copy, which cannot render here.
vi.mock("@medusajs/icons", () => ({ XMarkMini: () => null }))
vi.mock("@modules/store/components/store-hits", () => ({ default: () => null }))
vi.mock("@modules/store/components/store-refinements/sort-select", () => ({
  default: () => null,
}))
vi.mock("@modules/store/components/store-search-box", () => ({
  default: () => null,
}))
vi.mock("@modules/store/components/store-refinements/filter-drawer", () => ({
  default: () => null,
}))
vi.mock("@modules/common/components/localized-client-link", () => ({
  default: () => null,
}))

const LOCK = { attribute: "fragrance_family", value: "Woody" }
const lockFilter = { fragrance_family: { $eq: "Woody" } }

const settle = () =>
  vi.waitFor(
    async () => {
      await act(async () => {
        await new Promise((r) => setTimeout(r, 30))
      })
      expect(bodies.length).toBeGreaterThan(0)
      expect(
        document.querySelector("[data-testid=refinement-brand]")
      ).not.toBeNull()
    },
    { timeout: 4000, interval: 20 }
  )

const familyGroup = () =>
  document.querySelector("[data-testid=refinement-fragrance_family]")
const allFilters = () => bodies.flatMap((b) => b.queries.map((q) => q.filters))

beforeEach(() => {
  bodies.length = 0
  window.history.replaceState(null, "", "/fragrance/woody")
})
afterEach(cleanup)

describe("StoreTemplate with a locked filter", () => {
  it("applies the lock to every request and hides the family group", async () => {
    render(<StoreTemplate currencyCode="usd" lockedFilter={LOCK} heading="Woody" />)
    await settle()

    expect(allFilters().length).toBeGreaterThan(0)
    for (const filters of allFilters()) {
      expect(JSON.stringify(filters)).toContain(JSON.stringify(lockFilter).slice(1, -1))
    }
    expect(familyGroup()).toBeNull()
    expect(document.querySelector("h1")?.textContent).toBe("Woody")
  })

  it("keeps the lock when the URL carries a competing family refinement", async () => {
    window.history.replaceState(
      null,
      "",
      "/fragrance/woody?" +
        new URLSearchParams({
          "refinementList[fragrance_family][0]": "Oud",
          "refinementList[brand][0]": "Lattafa",
        }).toString()
    )
    render(<StoreTemplate currencyCode="usd" lockedFilter={LOCK} />)
    await settle()

    // the brand refinement from the URL still applies...
    await vi.waitFor(() =>
      expect(JSON.stringify(allFilters())).toContain("Lattafa")
    )
    // ...every request still carries the lock, and none asks for Oud.
    for (const filters of allFilters()) {
      expect(JSON.stringify(filters)).toContain('"fragrance_family":{"$eq":"Woody"}')
    }
    expect(JSON.stringify(allFilters())).not.toContain("Oud")
    expect(document.querySelector("[data-testid=current-refinements]")?.textContent ?? "").not.toContain(
      "Fragrance family"
    )
  })

  it("does not write the lock or a family refinement to the URL", async () => {
    window.history.replaceState(
      null,
      "",
      "/fragrance/woody?refinementList[fragrance_family][0]=Oud"
    )
    const push = vi.spyOn(window.history, "pushState")
    render(<StoreTemplate currencyCode="usd" lockedFilter={LOCK} />)
    await settle()
    await act(async () => {
      await new Promise((r) => setTimeout(r, 600))
    })
    for (const call of push.mock.calls) {
      expect(String(call[2])).not.toContain("fragrance_family")
    }
    push.mockRestore()
  })
})

describe("StoreTemplate without a locked filter", () => {
  it("shows the family group, sends no lock and keeps the default heading", async () => {
    render(<StoreTemplate currencyCode="usd" />)
    await settle()

    expect(familyGroup()).not.toBeNull()
    for (const filters of allFilters()) {
      expect(filters).toBeUndefined()
    }
    expect(document.querySelector("h1")?.textContent).toBe("All products")
  })

  it("applies a family refinement from the URL", async () => {
    window.history.replaceState(
      null,
      "",
      "/store?refinementList[fragrance_family][0]=Oud"
    )
    render(<StoreTemplate currencyCode="usd" />)
    await vi.waitFor(async () => {
      await act(async () => {
        await new Promise((r) => setTimeout(r, 30))
      })
      expect(JSON.stringify(allFilters())).toContain('"fragrance_family":{"$eq":"Oud"}')
    })
  })
})
