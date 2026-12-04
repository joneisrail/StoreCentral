import { describe, expect, it } from "vitest"
import type { HttpTypes } from "@medusajs/types"
import { findVariantByOptions, optionsAsKeymap } from "./variant-selection"

const variant = (id: string, options: Array<[string, string]>) =>
  ({
    id,
    options: options.map(([option_id, value]) => ({ option_id, value })),
  }) as unknown as HttpTypes.StoreProductVariant

describe("variant-selection", () => {
  it("maps options to a keymap and skips ones without an id", () => {
    const v = {
      options: [{ option_id: "o1", value: "50ml" }, { value: "x" }],
    } as unknown as HttpTypes.StoreProductVariant
    expect(optionsAsKeymap(v.options)).toEqual({ o1: "50ml" })
    expect(optionsAsKeymap(null)).toBeUndefined()
  })

  it("finds the variant whose options match exactly", () => {
    const a = variant("a", [["o1", "50ml"]])
    const b = variant("b", [["o1", "100ml"]])
    expect(findVariantByOptions([a, b], { o1: "100ml" })).toBe(b)
  })

  it("returns undefined for a partial, unknown or empty selection", () => {
    const a = variant("a", [["o1", "50ml"], ["o2", "EDP"]])
    expect(findVariantByOptions([a], { o1: "50ml" })).toBeUndefined()
    expect(findVariantByOptions([a], {})).toBeUndefined()
    expect(findVariantByOptions(undefined, {})).toBeUndefined()
  })
})
