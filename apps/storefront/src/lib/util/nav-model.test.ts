import type { HttpTypes } from "@medusajs/types"
import { describe, expect, it } from "vitest"

import { MAX_MENU_BRANDS, buildNavModel } from "./nav-model"

type Cat = HttpTypes.StoreProductCategory

const cat = (handle: string, over: Partial<Cat> = {}) =>
  ({ id: handle, name: handle, handle, ...over } as Cat)

const brandsTree = (names: string[]) => {
  const parent = cat("brands", { name: "Brands" })
  const children = names.map((name) =>
    cat(name.toLowerCase().replace(/\W+/g, "-"), {
      name,
      parent_category: parent,
      parent_category_id: "brands",
    })
  )

  return { ...parent, category_children: children } as Cat
}

// What the sort control writes: index "product", option
// "product/sort/created_at:desc", URL-encoded by the routing.
const NEW_ARRIVALS = "/store?sortBy=product%2Fsort%2Fcreated_at%3Adesc"

const PRIMARY = [
  { label: "Shop", href: "/store" },
  { label: "Fragrance", href: "/fragrance" },
  { label: "New Arrivals", href: NEW_ARRIVALS },
]

describe("buildNavModel", () => {
  it("has the same primary links for null, empty and full lists", () => {
    expect(buildNavModel(null).primary).toEqual(PRIMARY)
    expect(buildNavModel(undefined).primary).toEqual(PRIMARY)
    expect(buildNavModel([]).primary).toEqual(PRIMARY)
    expect(
      buildNavModel([brandsTree(["Dior"]), cat("body-care")]).primary
    ).toEqual(PRIMARY)
  })

  it("gives empty groups and the store link for no input", () => {
    for (const input of [null, undefined, []]) {
      const model = buildNavModel(input)

      expect(model.shopCategories).toEqual([])
      expect(model.brandGroups).toEqual([])
      expect(model.brandsHref).toBe("/store")
    }
  })

  it("with only Brands (the real catalogue) has no shop categories", () => {
    const model = buildNavModel([brandsTree(["Dior", "Guess"])])

    expect(model.shopCategories).toEqual([])
    expect(model.brandsHref).toBe("/categories/brands")
    expect(model.brandGroups.map((g) => g.letter)).toEqual(["D", "G"])
  })

  it("lists top-level non-brand categories with direct children", () => {
    const body = cat("body-care", {
      name: "Body Care",
      category_children: [
        cat("lotions", { name: "Lotions", parent_category_id: "body-care" }),
      ],
    })
    const child = cat("lotions", { name: "Lotions", parent_category: body })
    const model = buildNavModel([brandsTree(["Dior"]), body, child])

    expect(model.shopCategories).toEqual([
      {
        label: "Body Care",
        href: "/categories/body-care",
        children: [{ label: "Lotions", href: "/categories/lotions" }],
      },
    ])
  })

  it("caps categories at 6 and children at 8", () => {
    const kids = Array.from({ length: 12 }, (_, i) => cat(`k${i}`))
    const many = Array.from({ length: 9 }, (_, i) =>
      cat(`c${i}`, { category_children: kids })
    )
    const model = buildNavModel(many)

    expect(model.shopCategories).toHaveLength(6)
    expect(model.shopCategories[0].children).toHaveLength(8)
  })

  it("sorts brands case-insensitively and groups by letter, # last", () => {
    const model = buildNavModel([
      brandsTree(["zara", "Armani", "azzaro", "1881", "Burberry"]),
    ])

    expect(model.brandGroups).toEqual([
      {
        letter: "A",
        brands: [
          { label: "Armani", href: "/categories/armani" },
          { label: "azzaro", href: "/categories/azzaro" },
        ],
      },
      {
        letter: "B",
        brands: [{ label: "Burberry", href: "/categories/burberry" }],
      },
      { letter: "Z", brands: [{ label: "zara", href: "/categories/zara" }] },
      { letter: "#", brands: [{ label: "1881", href: "/categories/1881" }] },
    ])
  })

  it("spreads the cap across letters instead of cutting A-Z", () => {
    const names = [
      ...Array.from({ length: 10 }, (_, i) => `A${String(i).padStart(2, "0")}`),
      "B1",
      "B2",
      "B3",
      "Z1",
    ]
    const model = buildNavModel([brandsTree(names)], 6)
    const flat = model.brandGroups.flatMap((g) => g.brands)

    expect(flat).toHaveLength(6)
    expect(model.brandGroups.map((g) => g.letter)).toEqual(["A", "B", "Z"])
    expect(model.brandGroups.map((g) => g.brands.length)).toEqual([3, 2, 1])
    expect(model.brandGroups[0].brands.map((b) => b.label)).toEqual([
      "A00",
      "A01",
      "A02",
    ])
  })

  it("never exceeds MAX_MENU_BRANDS and keeps # last when spreading", () => {
    const names = Array.from(
      { length: 200 },
      (_, i) => `Brand ${String(i).padStart(3, "0")}`
    ).concat(["9 Lives", "Zed"])
    const model = buildNavModel([brandsTree(names)])
    const flat = model.brandGroups.flatMap((g) => g.brands)

    expect(flat).toHaveLength(MAX_MENU_BRANDS)
    expect(model.brandGroups.map((g) => g.letter)).toEqual(["B", "Z", "#"])
  })

  it("skips a shop category child with an empty handle", () => {
    const body = cat("body-care", {
      name: "Body Care",
      category_children: [
        cat("", { name: "No handle" }),
        cat("lotions", { name: "Lotions" }),
      ],
    })
    const model = buildNavModel([body])

    expect(model.shopCategories[0].children).toEqual([
      { label: "Lotions", href: "/categories/lotions" },
    ])
  })

  it("groups accented names under their base letter", () => {
    const model = buildNavModel([brandsTree(["Élan", "Etro", "Zed"])])

    expect(model.brandGroups.map((g) => g.letter)).toEqual(["E", "Z"])
    expect(model.brandGroups[0].brands.map((b) => b.label)).toEqual([
      "Élan",
      "Etro",
    ])
  })

  it("trims names and handles in links", () => {
    const parent = cat("brands", {
      category_children: [cat(" dior ", { name: "  Dior " })],
    })
    const model = buildNavModel([parent])

    expect(model.brandGroups[0].brands).toEqual([
      { label: "Dior", href: "/categories/dior" },
    ])
  })

  it("skips categories with a missing or empty handle or name", () => {
    const parent = cat("brands", {
      category_children: [
        cat("ok", { name: "Ok" }),
        cat("", { name: "No handle" }),
        cat("no-name", { name: "" }),
        { id: "x", name: "Undefined handle" } as Cat,
      ],
    })
    const model = buildNavModel([
      parent,
      cat("", { name: "Bad" }),
      cat("bad", { name: " " }),
      cat("good", { name: "Good" }),
    ])

    expect(model.shopCategories.map((c) => c.label)).toEqual(["Good"])
    expect(model.brandGroups).toEqual([
      { letter: "O", brands: [{ label: "Ok", href: "/categories/ok" }] },
    ])
  })
})
