import { describe, expect, it } from "vitest"
import { evaluateOverflow } from "./overflow-check.mjs"

describe("evaluateOverflow", () => {
  it("is true when scrollWidth exceeds clientWidth by more than 1", () => {
    expect(evaluateOverflow({ clientWidth: 320, scrollWidth: 322, offenders: ["div.x"] })).toEqual({ overflow: true, offenders: ["div.x"] })
  })
  it("tolerates a 1px rounding difference", () => {
    expect(evaluateOverflow({ clientWidth: 320, scrollWidth: 321, offenders: [] }).overflow).toBe(false)
  })
  it("is false when equal", () => {
    expect(evaluateOverflow({ clientWidth: 1280, scrollWidth: 1280, offenders: [] })).toEqual({ overflow: false, offenders: [] })
  })
  it("does not pass vacuously when nothing was measured", () => {
    expect(evaluateOverflow({ clientWidth: 0, scrollWidth: 0, offenders: [] }).overflow).toBe(true)
  })
})
