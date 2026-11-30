import { describe, expect, it } from "vitest"
import {
  LINE_QUANTITY_LIMIT,
  availabilityLabel,
  getAvailability,
  lineQuantityOptions,
  maxLineQuantity,
} from "./variant-stock"

describe("getAvailability", () => {
  it("treats untracked inventory as in stock without a limit", () => {
    expect(getAvailability({ manage_inventory: false, allow_backorder: false, inventory_quantity: 0 })).toEqual({
      state: "in_stock",
      max: null,
    })
  })
  it("reports backorder when allowed", () => {
    expect(
      getAvailability({ manage_inventory: true, allow_backorder: true, inventory_quantity: 0 })
    ).toEqual({ state: "backorder", max: null })
  })
  it("uses the tracked quantity as the limit", () => {
    expect(
      getAvailability({ manage_inventory: true, allow_backorder: false, inventory_quantity: 4 })
    ).toEqual({ state: "in_stock", max: 4 })
  })
  it("is out of stock at zero or missing quantity", () => {
    const out = { state: "out_of_stock", max: 0 }
    expect(
      getAvailability({ manage_inventory: true, allow_backorder: false, inventory_quantity: 0 })
    ).toEqual(out)
    expect(getAvailability({ manage_inventory: true, allow_backorder: false })).toEqual(out)
  })
  it("is out of stock when there is no variant", () => {
    expect(getAvailability(undefined)).toEqual({ state: "out_of_stock", max: 0 })
  })
})

describe("availabilityLabel", () => {
  it("labels each state", () => {
    expect(availabilityLabel({ state: "in_stock", max: null })).toBe("In stock")
    expect(availabilityLabel({ state: "backorder", max: null })).toBe("Available to order")
    expect(availabilityLabel({ state: "out_of_stock", max: 0 })).toBe("Out of stock")
  })
})

describe("maxLineQuantity", () => {
  it("uses the stock when inventory is tracked without backorder", () => {
    expect(
      maxLineQuantity({
        manage_inventory: true,
        allow_backorder: false,
        inventory_quantity: 3,
      })
    ).toBe(3)
  })

  it("caps a large stock at the select limit", () => {
    expect(
      maxLineQuantity({
        manage_inventory: true,
        allow_backorder: false,
        inventory_quantity: 250,
      })
    ).toBe(LINE_QUANTITY_LIMIT)
  })

  it("is zero when tracked stock is gone", () => {
    expect(
      maxLineQuantity({
        manage_inventory: true,
        allow_backorder: false,
        inventory_quantity: 0,
      })
    ).toBe(0)
  })

  it("falls back to the limit for backorder, untracked or unknown stock", () => {
    expect(
      maxLineQuantity({
        manage_inventory: true,
        allow_backorder: true,
        inventory_quantity: 1,
      })
    ).toBe(LINE_QUANTITY_LIMIT)
    expect(
      maxLineQuantity({ manage_inventory: false, inventory_quantity: 1 })
    ).toBe(LINE_QUANTITY_LIMIT)
    // The store cart API does not compute inventory_quantity.
    expect(
      maxLineQuantity({ manage_inventory: true, allow_backorder: false })
    ).toBe(LINE_QUANTITY_LIMIT)
    expect(maxLineQuantity(undefined)).toBe(LINE_QUANTITY_LIMIT)
    expect(maxLineQuantity(null)).toBe(LINE_QUANTITY_LIMIT)
    expect(LINE_QUANTITY_LIMIT).toBe(10)
  })
})

describe("lineQuantityOptions", () => {
  it("lists 1..max", () => {
    expect(lineQuantityOptions(3, 1)).toEqual([1, 2, 3])
  })

  it("keeps the current quantity selectable when it is above the max", () => {
    expect(lineQuantityOptions(2, 5)).toEqual([1, 2, 5])
  })

  it("always offers at least 1", () => {
    expect(lineQuantityOptions(0, 1)).toEqual([1])
  })
})
