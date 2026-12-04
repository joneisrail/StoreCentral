import { describe, expect, it } from "vitest"
import { buildStripeAppearance } from "./stripe-appearance"

const tokens: Record<string, string> = {
  "--sc-gold-deep": "gold-value",
  "--sc-paper": "paper-value",
  "--sc-charcoal": "charcoal-value",
  "--sc-error": "error-value",
  "--font-sans": "Inter, sans-serif",
}
const read = (name: string) => tokens[name] ?? ""

describe("buildStripeAppearance", () => {
  it("uses the night theme in dark mode and stripe in light mode", () => {
    expect(buildStripeAppearance(read, "dark").theme).toBe("night")
    expect(buildStripeAppearance(read, "light").theme).toBe("stripe")
  })

  it("passes the token values through as variables", () => {
    expect(buildStripeAppearance(read, "dark").variables).toEqual({
      colorPrimary: "gold-value",
      colorBackground: "paper-value",
      colorText: "charcoal-value",
      colorDanger: "error-value",
      fontFamily: "Inter, sans-serif, system-ui, sans-serif",
      borderRadius: "2px",
    })
  })

  it("omits blank colours so Stripe keeps its theme default", () => {
    const variables = buildStripeAppearance(
      (name) => (name === "--sc-paper" ? "  " : read(name)),
      "dark"
    ).variables!
    expect("colorBackground" in variables).toBe(false)
    expect(variables.colorText).toBe("charcoal-value")
  })

  it("falls back to a system font when the font variable is blank", () => {
    const variables = buildStripeAppearance(() => "", "light").variables!
    expect(variables.fontFamily).toBe("system-ui, sans-serif")
    expect(Object.keys(variables).sort()).toEqual(["borderRadius", "fontFamily"])
  })

  it("appends a generic fallback to hashed next/font family names", () => {
    const hashed = "'__Jost_abc', '__Jost_Fallback_abc'"
    const { fontFamily } = buildStripeAppearance(
      (name) => (name === "--font-sans" ? hashed : read(name)),
      "dark"
    ).variables!
    expect(fontFamily!.startsWith(hashed)).toBe(true)
    expect(fontFamily!.endsWith("system-ui, sans-serif")).toBe(true)
  })

  it("never returns undefined or empty values", () => {
    for (const mode of ["dark", "light"] as const) {
      const values = Object.values(
        buildStripeAppearance(() => "", mode).variables!
      )
      expect(values.every((v) => typeof v === "string" && v.length > 0)).toBe(
        true
      )
    }
  })
})
