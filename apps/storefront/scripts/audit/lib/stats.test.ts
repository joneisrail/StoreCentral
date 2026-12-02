import { describe, expect, it } from "vitest"
import { median, percentile, summarise } from "./stats.mjs"

describe("median", () => {
  it("handles odd, even, empty and single inputs", () => {
    expect(median([3, 1, 2])).toBe(2)
    expect(median([1, 2, 3, 4])).toBe(2.5)
    expect(median([])).toBeNull()
    expect(median([7])).toBe(7)
  })
  it("does not mutate its input", () => {
    const a = [3, 1, 2]
    median(a)
    expect(a).toEqual([3, 1, 2])
  })
})

describe("percentile", () => {
  const twenty = Array.from({ length: 20 }, (_, i) => i + 1)
  it("uses nearest rank", () => {
    expect(percentile(twenty, 95)).toBe(19)
    expect(percentile(twenty, 50)).toBe(10)
    expect(percentile(twenty, 100)).toBe(20)
  })
  it("returns a value from the data for fewer than 20 samples", () => {
    const data = [5, 1, 9]
    expect(data).toContain(percentile(data, 95))
    expect(percentile(data, 95)).toBe(9)
  })
  it("returns null for empty input", () => {
    expect(percentile([], 50)).toBeNull()
  })
  it("clamps p outside 0..100", () => {
    expect(percentile(twenty, -10)).toBe(1)
    expect(percentile(twenty, 0)).toBe(1)
    expect(percentile(twenty, 250)).toBe(20)
  })
})

describe("summarise", () => {
  it("summarises integers", () => {
    expect(summarise([4, 1, 3, 2])).toEqual({ n: 4, min: 1, p50: 2, p95: 4, max: 4 })
  })
  it("returns null for empty input", () => {
    expect(summarise([])).toBeNull()
  })
})
