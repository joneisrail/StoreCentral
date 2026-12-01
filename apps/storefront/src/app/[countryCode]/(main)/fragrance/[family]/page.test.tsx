import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND")
  },
}))
vi.mock("@lib/data/regions", () => ({
  getRegion: async () => ({ currency_code: "usd" }),
}))
const counts = vi.hoisted(() => ({ value: { ok: true, counts: {} } as unknown }))
vi.mock("@lib/data/fragrance-counts", () => ({
  getFamilyCounts: async () => counts.value,
}))
vi.mock("@modules/fragrance/templates/family-page", () => ({ default: () => null }))

import FamilyRoute, { generateMetadata } from "./page"

const params = (family: string) => ({
  params: Promise.resolve({ countryCode: "us", family }),
  searchParams: Promise.resolve({ view: "list" }),
})

beforeEach(() => {
  counts.value = { ok: true, counts: {} }
})

describe("fragrance family route", () => {
  it("404s an unknown slug, in the page and its metadata", async () => {
    await expect(FamilyRoute(params("nope"))).rejects.toThrow("NEXT_NOT_FOUND")
    await expect(generateMetadata(params("nope"))).rejects.toThrow("NEXT_NOT_FOUND")
    await expect(FamilyRoute(params("Woody"))).rejects.toThrow("NEXT_NOT_FOUND")
  })

  it("passes the family, counts and view down", async () => {
    counts.value = { ok: true, counts: { Woody: 4 } }
    const el = (await FamilyRoute(params("woody"))) as {
      props: Record<string, unknown>
    }
    expect(el.props).toMatchObject({
      family: { slug: "woody", label: "Woody" },
      counts: { Woody: 4 },
      currencyCode: "usd",
      initialView: "list",
    })
  })

  it("passes null counts when they are unavailable", async () => {
    counts.value = { ok: false }
    const el = (await FamilyRoute(params("woody"))) as {
      props: { counts: unknown }
    }
    expect(el.props.counts).toBeNull()
  })

  it("titles with only the label and is indexable when tagged or counts are unknown", async () => {
    counts.value = { ok: true, counts: { Woody: 4 } }
    const tagged = await generateMetadata(params("woody"))
    expect(tagged.title).toBe("Woody fragrances")
    expect(tagged.robots).toBeUndefined()

    counts.value = { ok: false }
    expect((await generateMetadata(params("woody"))).robots).toBeUndefined()
  })

  it("is noindex when the family has no products", async () => {
    counts.value = { ok: true, counts: { Oud: 1 } }
    expect((await generateMetadata(params("woody"))).robots).toEqual({ index: false })
    counts.value = { ok: true, counts: { Woody: 0 } }
    expect((await generateMetadata(params("woody"))).robots).toEqual({ index: false })
  })
})
