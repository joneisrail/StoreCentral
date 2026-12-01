import { parseSinceHours, waitMs } from "../helpers/reindex-since"

describe("parseSinceHours", () => {
  it("defaults to 12 when unset or blank", () => {
    expect(parseSinceHours(undefined)).toEqual({ hours: 12 })
    expect(parseSinceHours("  ")).toEqual({ hours: 12 })
  })
  it("accepts integers 1..720", () => {
    expect(parseSinceHours("1").hours).toBe(1)
    expect(parseSinceHours(" 720 ").hours).toBe(720)
    expect(parseSinceHours("24").warning).toBeUndefined()
  })
  it("falls back with a warning on invalid values", () => {
    for (const bad of ["0", "721", "-3", "1.5", "abc", "12h"]) {
      const r = parseSinceHours(bad)
      expect(r.hours).toBe(12)
      expect(r.warning).toContain("REINDEX_SINCE_HOURS")
    }
  })
})

describe("waitMs", () => {
  it("scales with count and caps at 5 minutes", () => {
    expect(waitMs(0)).toBe(20_000)
    expect(waitMs(40)).toBe(21_000)
    expect(waitMs(10_000_000)).toBe(300_000)
  })
})
