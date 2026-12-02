import { describe, expect, it } from "vitest"
import { evaluateTabOrder } from "./keyboard-check.mjs"

const stop = (landmark: string | null, visibleFocus = true) => ({ tag: "a", role: null, name: landmark ?? "x", landmark, visibleFocus })

describe("evaluateTabOrder", () => {
  it("reports expected stops that were never reached", () => {
    const r = evaluateTabOrder([stop("menu"), stop("search"), stop(null)], ["menu", "search", "cart", "account"])
    expect(r.reached).toEqual(["menu", "search"])
    expect(r.missing).toEqual(["cart", "account"])
    expect(r.noFocusRing).toBe(0)
  })
  it("counts stops with no visible focus", () => {
    const r = evaluateTabOrder([stop("menu", false), stop("search"), stop(null, false)], ["menu"])
    expect(r.noFocusRing).toBe(2)
  })
  it("treats everything as missing when there are no stops", () => {
    expect(evaluateTabOrder([], ["menu", "cart"])).toEqual({ reached: [], missing: ["menu", "cart"], noFocusRing: 0 })
  })
  it("matches by name when a stop has no landmark", () => {
    const r = evaluateTabOrder([{ tag: "button", role: null, name: "Add to cart", visibleFocus: true }], ["add-to-cart"])
    expect(r.reached).toEqual(["add-to-cart"])
  })
})

import { isRevisit } from "./keyboard-check.mjs"

describe("isRevisit", () => {
  it("does not end the loop for distinct elements that share tag and name", () => {
    const seen = new Set<string>(["1"]) // first "a / Add to cart"
    expect(isRevisit(seen, "2")).toBe(false) // second, different "a / Add to cart"
  })
  it("ends the loop when an already visited id comes back", () => {
    expect(isRevisit(new Set(["1", "2"]), "2")).toBe(true)
    expect(isRevisit(new Set(["1", "2"]), 1)).toBe(true)
  })
  it("never treats a missing id as a revisit", () => {
    expect(isRevisit(new Set(["1"]), null)).toBe(false)
    expect(isRevisit(new Set(["1"]), undefined)).toBe(false)
  })
})
