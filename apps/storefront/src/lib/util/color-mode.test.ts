import { describe, expect, it } from "vitest"
import {
  DEFAULT_MODE,
  MODE_COOKIE,
  modeCookieString,
  otherMode,
  parseMode,
} from "./color-mode"

describe("parseMode", () => {
  it("returns light only for the exact string light", () => {
    expect(parseMode("light")).toBe("light")
  })

  it("returns dark for everything else", () => {
    for (const value of [
      "dark",
      undefined,
      null,
      "",
      "LIGHT",
      "light ",
      "\u0000",
      "x".repeat(500),
    ]) {
      expect(parseMode(value)).toBe("dark")
    }
  })
})

describe("constants", () => {
  it("uses the sc-mode cookie and a dark default", () => {
    expect(MODE_COOKIE).toBe("sc-mode")
    expect(DEFAULT_MODE).toBe("dark")
  })
})

describe("otherMode", () => {
  it("flips both ways", () => {
    expect(otherMode("dark")).toBe("light")
    expect(otherMode("light")).toBe("dark")
  })
})

describe("modeCookieString", () => {
  it("builds the cookie without Secure by default", () => {
    expect(modeCookieString("light")).toBe(
      "sc-mode=light; Path=/; Max-Age=31536000; SameSite=Lax"
    )
  })

  it("appends Secure when asked", () => {
    expect(modeCookieString("dark", true).endsWith("; Secure")).toBe(true)
  })
})
