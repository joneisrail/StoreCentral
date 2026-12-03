import { describe, expect, it } from "vitest"
import { navigationFailure } from "./browser.mjs"

describe("navigationFailure", () => {
  it("reports a null response without failed as a failure", () => {
    expect(navigationFailure({ status: null })).toMatch(/no response/)
  })
  it("passes through failed, HTTP errors, and accepts 2xx", () => {
    expect(navigationFailure({ status: 200, failed: "timeout after 45 s" })).toBe("timeout after 45 s")
    expect(navigationFailure({ status: 404 })).toBe("HTTP 404")
    expect(navigationFailure({ status: 200 })).toBeNull()
  })
})
