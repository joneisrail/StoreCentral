import { describe, expect, it } from "vitest"
import { renderSummary, renderTable } from "./report.mjs"

describe("renderTable", () => {
  it("renders GitHub markdown with n/a for null and escaped pipes", () => {
    const out = renderTable(["Page", "Score"], [["a|b", 91], ["c", null]])
    expect(out).toBe(["| Page | Score |", "| --- | --- |", "| a\\|b | 91 |", "| c | n/a |"].join("\n"))
  })
})

describe("renderSummary", () => {
  it("prints status and no score for a failed page", () => {
    const out = renderSummary({
      kind: "lighthouse",
      pages: [
        { id: "home", path: "/", status: 200, scores: { performance: 95 } },
        { id: "cart", path: "/cart", status: 500, failed: true, scores: { performance: 99 } },
      ],
    })
    const lines = out.split("\n")
    const cartLine = lines.find((l: string) => l.includes("/cart"))!
    expect(cartLine).toContain("500")
    expect(cartLine).toContain("failed")
    expect(cartLine).not.toContain("99")
    expect(lines.find((l: string) => l.includes("| home"))).toContain("95")
  })
})
