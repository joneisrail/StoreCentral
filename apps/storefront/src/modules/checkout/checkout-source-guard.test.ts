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

// A namespace (`import * as`) or default import of the cart module would get
// around the named-import checks.
const WHOLE_MODULE_IMPORT =
  /import\s+(?:type\s+)?(?:\*\s*as\s+\w+|\w+)\s*(?:,\s*\{[^}]*\})?\s*from\s*["']@lib\/data\/cart["']/

// The server code that builds text the UI renders (setAddresses returns its
// text through useActionState). Raw error text may only reach console.error
// or go through the mapper.
const LIB_DATA = path.resolve(__dirname, "..", "..", "lib", "data")
const libFiles = ["cart.ts", "checkout-actions.ts"].map((name) => ({
  rel: `lib/data/${name}`,
  text: readFileSync(path.join(LIB_DATA, name), "utf8"),
}))

const RAW_ERROR_TEXT =
  /\b(?:e|err|error)\.message\b|\bString\(\s*(?:e|err|error)\s*\)/

// Drops console.error calls and mapper calls, so only other uses remain.
const withoutAllowedUses = (text: string) =>
  text
    .replace(/console\.error\([\s\S]*?\)\s*(?:\n|$)/g, "\n")
    .replace(/mapCheckoutError\([^)]*\)\.message/g, "")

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

  it("imports @lib/data/cart only by name (no namespace or default import)", () => {
    const offenders = files.filter((f) => WHOLE_MODULE_IMPORT.test(f.text))
    expect(offenders.map((f) => f.rel)).toEqual([])
  })

  it("scans the cart server code", () => {
    expect(libFiles.map((f) => f.rel)).toEqual([
      "lib/data/cart.ts",
      "lib/data/checkout-actions.ts",
    ])
    expect(libFiles.every((f) => f.text.length > 0)).toBe(true)
  })

  it("returns no raw error text from the cart server code or the checkout UI", () => {
    const offenders = [...libFiles, ...files].filter((f) =>
      RAW_ERROR_TEXT.test(withoutAllowedUses(f.text))
    )
    expect(offenders.map((f) => f.rel)).toEqual([])
  })

  it("the import and raw-text patterns catch what they should", () => {
    expect(WHOLE_MODULE_IMPORT.test('import * as cart from "@lib/data/cart"')).toBe(true)
    expect(WHOLE_MODULE_IMPORT.test('import cart from "@lib/data/cart"')).toBe(true)
    expect(WHOLE_MODULE_IMPORT.test('import cart, { x } from "@lib/data/cart"')).toBe(true)
    expect(WHOLE_MODULE_IMPORT.test('import { retrieveCart } from "@lib/data/cart"')).toBe(false)
    expect(RAW_ERROR_TEXT.test(withoutAllowedUses("return e.message"))).toBe(true)
    expect(RAW_ERROR_TEXT.test(withoutAllowedUses("return String(err)"))).toBe(true)
    expect(RAW_ERROR_TEXT.test(withoutAllowedUses("setError(error.message)"))).toBe(true)
    expect(
      RAW_ERROR_TEXT.test(withoutAllowedUses("return mapCheckoutError(e).message"))
    ).toBe(false)
    expect(
      RAW_ERROR_TEXT.test(withoutAllowedUses('console.error("x", e.message)\n'))
    ).toBe(false)
  })

  it("has no manual-payment button or manual provider rendering", () => {
    const offenders = files.filter((f) =>
      /ManualTestPaymentButton|isManual\(|PaymentTest\b|payment-test/.test(f.text)
    )
    expect(offenders.map((f) => f.rel)).toEqual([])
    expect(existsSync(path.join(root, "components/payment-test"))).toBe(false)
  })
})
