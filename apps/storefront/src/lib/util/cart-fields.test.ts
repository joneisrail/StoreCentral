import { describe, expect, it } from "vitest"
import { DEFAULT_CART_FIELDS, withCompletedAt } from "./cart-fields"

describe("withCompletedAt", () => {
  it("adds +completed_at to the additive default list, keeping Medusa's default totals", () => {
    expect(withCompletedAt(DEFAULT_CART_FIELDS)).toBe(
      "*items, *region, *items.product, *items.variant, *items.thumbnail, *items.metadata, +items.total, *promotions, +shipping_methods.name,+completed_at"
    )
  })

  it("never adds a plain entry to a list of only +, * or - entries", () => {
    for (const list of ["*items", "+total", "-metadata", "*items, +items.total"]) {
      expect(withCompletedAt(list)).toBe(`${list},+completed_at`)
    }
  })

  it("adds plain completed_at to an explicit list", () => {
    expect(withCompletedAt("id,region_id")).toBe("id,region_id,completed_at")
    expect(withCompletedAt("id,*payment_collection")).toBe(
      "id,*payment_collection,completed_at"
    )
  })

  it("leaves a list that already asks for completed_at alone", () => {
    expect(withCompletedAt("id,completed_at")).toBe("id,completed_at")
    expect(withCompletedAt("*items,+completed_at")).toBe("*items,+completed_at")
  })

  it("returns +completed_at for an empty list", () => {
    expect(withCompletedAt("")).toBe("+completed_at")
  })
})
