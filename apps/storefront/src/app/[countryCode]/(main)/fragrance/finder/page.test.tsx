import { describe, expect, it, vi } from "vitest"

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND")
  },
}))
vi.mock("@lib/data/regions", () => ({
  getRegion: async () => ({ currency_code: "usd" }),
}))
vi.mock("@modules/fragrance/templates/finder", () => ({ default: () => null }))

import { generateMetadata } from "./page"

const props = (searchParams?: Record<string, string | string[] | undefined>) => ({
  params: Promise.resolve({ countryCode: "us" }),
  searchParams: searchParams ? Promise.resolve(searchParams) : undefined,
})

describe("finder route metadata", () => {
  it("is indexable with no search params", async () => {
    const meta = await generateMetadata(props({}))
    expect(meta.title).toBe("Fragrance finder")
    expect(meta.robots).toBeUndefined()
    expect((await generateMetadata(props())).robots).toBeUndefined()
  })

  it("is noindex whenever any search param is present", async () => {
    for (const sp of [
      { family: "woody" },
      { notes: "Rose" },
      { junk: "1" },
      { family: ["woody", "oud"] },
      { family: "" },
    ]) {
      expect((await generateMetadata(props(sp))).robots).toEqual({ index: false })
    }
  })
})
