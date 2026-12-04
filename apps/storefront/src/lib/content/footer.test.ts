import { describe, expect, it } from "vitest"

import { footerContent, getFooterTrustItems } from "./footer"

describe("getFooterTrustItems", () => {
  it("ships the four owner-supplied defaults", () => {
    expect(getFooterTrustItems()).toEqual([
      "100% Authentic Fragrances",
      "Multiple International Brands",
      "Secure Payments",
      "Fast Delivery",
    ])
    expect(footerContent.trustItems).toHaveLength(4)
  })

  it("trims, drops blanks and caps at four", () => {
    expect(getFooterTrustItems(["  a ", "", "   ", "b", "c", "d", "e"])).toEqual([
      "a",
      "b",
      "c",
      "d",
    ])
  })

  it("returns an empty list for no items", () => {
    expect(getFooterTrustItems([])).toEqual([])
  })
})
