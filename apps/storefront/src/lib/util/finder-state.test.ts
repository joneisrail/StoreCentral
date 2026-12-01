import { describe, expect, it } from "vitest"
import {
  EMPTY_FINDER_STATE,
  finderToFacetFilters,
  isFinderNote,
  paramsFromSearch,
  parseFinderState,
  serializeFinderState,
  type FinderState,
} from "./finder-state"

describe("parseFinderState", () => {
  it("reads slugs into canonical labels, in URL order", () => {
    expect(
      parseFinderState({
        family: "woody,oud",
        match: "all",
        gender: "Men,Unisex",
        stock: "1",
        notes: "Rose,Amber",
      })
    ).toEqual({
      families: ["Woody", "Oud"],
      match: "all",
      genders: ["Men", "Unisex"],
      inStock: true,
      notes: ["Rose", "Amber"],
    })
  })

  it("defaults to the empty state", () => {
    expect(parseFinderState({})).toEqual(EMPTY_FINDER_STATE)
  })

  it("drops anything outside the vocabulary, empties and duplicates", () => {
    const s = parseFinderState({
      family: "woody,,;oud,<script>alert(1)</script>,Woody,WOODY,woody,oud",
      match: "<script>",
      gender: "Men,men,Kids,<b>,Men",
      stock: "yes",
    })
    expect(s.families).toEqual(["Woody", "Oud"])
    expect(s.match).toBe("any")
    expect(s.genders).toEqual(["Men"])
    expect(s.inStock).toBe(false)
  })

  it("caps and de-duplicates notes", () => {
    const long = "x".repeat(500)
    const s = parseFinderState({ notes: `Rose,rose,ROSE,,${long},<script>` })
    expect(s.notes[0]).toBe("Rose")
    expect(s.notes.filter((n) => n.toLowerCase() === "rose")).toHaveLength(1)
    for (const n of s.notes) expect(n.length).toBeLessThanOrEqual(60)
    const many = Array.from({ length: 100 }, (_, i) => `n${i}`).join(",")
    expect(parseFinderState({ notes: many }).notes.length).toBeLessThanOrEqual(10)
  })

  it("uses the first value of an array param and ignores non-strings", () => {
    expect(parseFinderState({ family: ["oud", "woody"] }).families).toEqual([
      "Oud",
    ])
    expect(parseFinderState({ family: [] }).families).toEqual([])
    expect(
      parseFinderState({ family: 5 as unknown as string }).families
    ).toEqual([])
  })

  it("never yields more than 12 families", () => {
    const all =
      "fresh,woody,oriental,floral,citrus,sweet,gourmand,aquatic,aromatic,spicy,oud,vanilla,fresh,woody"
    expect(parseFinderState({ family: all }).families).toHaveLength(12)
  })

  it("strips control characters from notes", () => {
    expect(parseFinderState({ notes: "Ro\u0000se\n" }).notes).toEqual(["Rose"])
  })
})

describe("paramsFromSearch", () => {
  it("keeps repeated keys as arrays", () => {
    expect(paramsFromSearch("?family=oud&family=woody&match=all")).toEqual({
      family: ["oud", "woody"],
      match: "all",
    })
  })
})

describe("serializeFinderState", () => {
  const full: FinderState = {
    families: ["Woody", "Oud"],
    match: "all",
    genders: ["Men"],
    inStock: true,
    notes: ["Rose", "Black Pepper"],
  }

  it("writes slugs, omitting defaults", () => {
    expect(serializeFinderState(EMPTY_FINDER_STATE)).toBe("")
    expect(
      serializeFinderState({ ...EMPTY_FINDER_STATE, families: ["Woody", "Oud"] })
    ).toBe("?family=woody,oud")
    expect(serializeFinderState(full)).toBe(
      "?family=woody,oud&match=all&gender=Men&stock=1&notes=Rose,Black%20Pepper"
    )
  })

  it("round-trips through parse", () => {
    const url = serializeFinderState(full)
    expect(parseFinderState(paramsFromSearch(url))).toEqual(full)
  })

  it("escapes hostile note text", () => {
    const out = serializeFinderState({
      ...full,
      notes: ["a&b=c", "<script>"],
    })
    expect(out).not.toContain("<")
    expect(out).not.toContain("&b=")
  })
})

describe("finderToFacetFilters", () => {
  it("match any is one OR group per attribute, ANDed", () => {
    expect(
      finderToFacetFilters({
        families: ["Woody", "Oud"],
        match: "any",
        genders: ["Men", "Women"],
        inStock: true,
        notes: ["Rose", "Amber"],
      })
    ).toEqual([
      ["fragrance_family:Woody", "fragrance_family:Oud"],
      ["gender:Men", "gender:Women"],
      "in_stock:true",
      ["notes:Rose", "notes:Amber"],
    ])
  })

  it("match all is one clause per family", () => {
    expect(
      finderToFacetFilters({
        ...EMPTY_FINDER_STATE,
        families: ["Woody", "Oud"],
        match: "all",
      })
    ).toEqual(["fragrance_family:Woody", "fragrance_family:Oud"])
  })

  it("is empty for the empty state", () => {
    expect(finderToFacetFilters(EMPTY_FINDER_STATE)).toEqual([])
  })

  it("parse drops notes containing a colon", () => {
    expect(
      parseFinderState({ notes: "fragrance_family:x,Rose" }).notes
    ).toEqual(["Rose"])
  })

  it("drops notes containing a comma, which cannot round-trip", () => {
    expect(isFinderNote("Sandalwood, Mysore")).toBe(false)
    expect(isFinderNote("Rose")).toBe(true)
    expect(isFinderNote("-Rose")).toBe(false)
    expect(isFinderNote("a:b")).toBe(false)
    expect(isFinderNote("")).toBe(false)
  })

  it("parse drops notes that would read as an exclusion", () => {
    expect(parseFinderState({ notes: "-Rose,Amber" }).notes).toEqual(["Amber"])
  })
})
