import { existsSync, readdirSync, readFileSync, statSync } from "fs"
import path from "path"
import { describe, expect, it } from "vitest"

// Source guard for the checkout UI: no raw error text reaches the page, the
// UI calls only the result-returning actions, and nothing can place an order
// with the simulated (manual) payment provider.

const root = path.resolve(__dirname)

const sources = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name)
    if (statSync(full).isDirectory()) {
      return sources(full)
    }
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : []
  })

const files = sources(root).map((file) => ({
  rel: path.relative(root, file).replace(/\\/g, "/"),
  text: readFileSync(file, "utf8"),
}))

describe("checkout source guard", () => {
  it("scans the checkout components", () => {
    expect(files.some((f) => f.rel === "components/payment/index.tsx")).toBe(
      true
    )
    expect(
      files.some((f) => f.rel === "components/payment-button/index.tsx")
    ).toBe(true)
  })

  it("renders no `.message` of a caught error except through the mapper", () => {
    const offenders = files.filter((f) =>
      /\.message\b/.test(
        f.text.replace(/mapCheckoutError\([^)]*\)\.message/g, "")
      )
    )
    expect(offenders.map((f) => f.rel)).toEqual([])
  })

  it("imports no throwing cart actions for payment or order placement", () => {
    const offenders = files.filter((f) =>
      Array.from(
        f.text.matchAll(/import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*["']@lib\/data\/cart["']/g)
      ).some((m) =>
        /\b(placeOrder|initiatePaymentSession|setPaymentMethod)\b/.test(m[1])
      )
    )
    expect(offenders.map((f) => f.rel)).toEqual([])
  })

  it("has no manual-payment button or manual provider rendering", () => {
    const offenders = files.filter((f) =>
      /ManualTestPaymentButton|isManual\(|PaymentTest\b|payment-test/.test(f.text)
    )
    expect(offenders.map((f) => f.rel)).toEqual([])
    expect(existsSync(path.join(root, "components/payment-test"))).toBe(false)
  })
})
