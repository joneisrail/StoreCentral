import { describe, expect, it } from "vitest"
import { getTrustItems } from "./product-page"

describe("getTrustItems", () => {
  it("defaults to an empty list", () => {
    expect(getTrustItems()).toEqual([])
  })

  it("drops items with a blank title", () => {
    expect(
      getTrustItems([{ title: "  " }, { title: "" }, { title: "Free returns" }])
    ).toEqual([{ title: "Free returns" }])
  })

  it("trims titles and texts and drops blank text", () => {
    expect(
      getTrustItems([
        { title: "  Authentic ", text: " Sourced direct " },
        { title: "Gift wrap", text: "   " },
      ])
    ).toEqual([{ title: "Authentic", text: "Sourced direct" }, { title: "Gift wrap" }])
  })

  it("keeps at most four items", () => {
    const items = Array.from({ length: 6 }, (_, i) => ({ title: `T${i}` }))
    expect(getTrustItems(items).map((i) => i.title)).toEqual([
      "T0",
      "T1",
      "T2",
      "T3",
    ])
  })
})
