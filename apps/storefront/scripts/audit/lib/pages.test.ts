import { describe, expect, it } from "vitest"
import { buildPageList } from "./pages.mjs"

describe("buildPageList", () => {
  it("omits product and collection rows when handles are null", () => {
    const list = buildPageList({ productHandle: null, collectionHandle: null })
    expect(list.map((p) => [p.id, p.path, p.kind])).toEqual([
      ["home", "/", "page"],
      ["store", "/store", "page"],
      ["fragrance", "/fragrance", "page"],
      ["family", "/fragrance/woody", "page"],
      ["finder", "/fragrance/finder?family=woody", "page"],
      ["search", "/search", "page"],
      ["cart", "/cart", "page"],
      ["signin", "/account", "page"],
    ])
  })
  it("includes encoded handles when present", () => {
    const list = buildPageList({ productHandle: "a b/c", collectionHandle: "mens & co" })
    expect(list.find((p) => p.id === "product")).toEqual({
      id: "product",
      path: "/products/a%20b%2Fc",
      kind: "product",
    })
    expect(list.find((p) => p.id === "collection")).toEqual({
      id: "collection",
      path: "/collections/mens%20%26%20co",
      kind: "collection",
    })
  })
})
