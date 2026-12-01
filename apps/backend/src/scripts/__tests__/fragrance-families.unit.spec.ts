import fixture from "../../__tests__/fixtures/fragrance-families.json"
import {
  FRAGRANCE_FAMILIES,
  canonicalFamily,
  parseFamilyCell,
} from "../helpers/fragrance-families"

describe("fragrance family vocabulary", () => {
  it("equals the shared fixture, in order", () => {
    expect(FRAGRANCE_FAMILIES).toEqual(fixture)
    expect(FRAGRANCE_FAMILIES).toHaveLength(12)
  })

  it("canonicalises labels case-insensitively", () => {
    expect(canonicalFamily(" woody ")).toBe("Woody")
    expect(canonicalFamily("OUD")).toBe("Oud")
    expect(canonicalFamily("Musky")).toBeNull()
    expect(canonicalFamily("")).toBeNull()
  })

  it("parses a families cell", () => {
    expect(parseFamilyCell("Woody; Oud ; woody")).toEqual({ families: ["Woody", "Oud"], unknown: [] })
    expect(parseFamilyCell("Woody, Leathery")).toEqual({ families: ["Woody"], unknown: ["Leathery"] })
    expect(parseFamilyCell("  ")).toEqual({ families: [], unknown: [] })
  })
})
