import { describe, expect, it } from "vitest"
import { modeCookie, navigationFailure } from "./browser.mjs"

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

describe("modeCookie", () => {
  it("pins the storefront colour mode cookie to the base URL origin", () => {
    expect(modeCookie("light", "http://localhost:8000/us")).toEqual({ name: "sc-mode", value: "light", url: "http://localhost:8000" })
    expect(modeCookie("dark", "https://shop.example/us")).toEqual({ name: "sc-mode", value: "dark", url: "https://shop.example" })
  })
  it("sets nothing for unset or unknown modes", () => {
    expect(modeCookie(undefined, "http://localhost:8000/us")).toBeNull()
    expect(modeCookie("sepia", "http://localhost:8000/us")).toBeNull()
  })
})
