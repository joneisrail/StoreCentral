import { describe, expect, it } from "vitest"

import fixture from "../__fixtures__/fragrance-families.json"
import { FRAGRANCE_FAMILIES, familyFromSlug, familyHref } from "./fragrance-families"

describe("fragrance vocabulary", () => {
  it("equals the shared fixture, in order", () => {
    expect(FRAGRANCE_FAMILIES).toEqual(fixture)
    expect(FRAGRANCE_FAMILIES).toHaveLength(12)
  })

  it("resolves exact lowercase slugs only", () => {
    expect(familyFromSlug("woody")).toEqual({ slug: "woody", label: "Woody" })
    expect(familyFromSlug("Woody")).toBeUndefined()
    expect(familyFromSlug("WOODY")).toBeUndefined()
    expect(familyFromSlug("nope")).toBeUndefined()
    expect(familyFromSlug("constructor")).toBeUndefined()
  })

  it("builds the family href", () => {
    expect(familyHref("oud")).toBe("/fragrance/oud")
  })
})
