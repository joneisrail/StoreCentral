import { readdirSync, readFileSync, statSync } from "fs"
import path from "path"
import { describe, expect, it } from "vitest"

// Source guard for every UI that mutates the cart: no raw error text reaches
// the page and only the result-returning actions are called.

const src = path.resolve(__dirname, "..", "..")

const sources = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name)
    if (statSync(full).isDirectory()) {
      return sources(full)
    }
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : []
  })

const roots = [
  "modules/cart",
  "modules/checkout",
  "modules/layout/components/cart-dropdown",
  "modules/common/components/delete-button",
  "modules/products/components/product-actions",
  "modules/store/components/store-hits/quick-add.tsx",
]

const files = roots.flatMap((root) => {
  const full = path.join(src, root)
  return (statSync(full).isDirectory() ? sources(full) : [full]).map((file) => ({
    rel: path.relative(src, file).replace(/\\/g, "/"),
    text: readFileSync(file, "utf8"),
  }))
})

const THROWING_MUTATIONS =
  /\b(addToCart|updateLineItem|deleteLineItem|applyPromotions|applyPromotionCode|removeDiscount|setShippingMethod|placeOrder|initiatePaymentSession)\b/

// A namespace (`import * as`) or default import of the cart module would get
// around the named-import check.
const WHOLE_MODULE_IMPORT =
  /import\s+(?:type\s+)?(?:\*\s*as\s+\w+|\w+)\s*(?:,\s*\{[^}]*\})?\s*from\s*["']@lib\/data\/cart["']/

// The server code that builds text the UI renders. Raw error text may only
// reach console.error or go through the mapper.
const libFiles = ["cart.ts", "checkout-actions.ts"].map((name) => ({
  rel: `lib/data/${name}`,
  text: readFileSync(path.join(src, "lib", "data", name), "utf8"),
}))

const RAW_ERROR_TEXT =
  /\b(?:e|err|error)\.message\b|\bString\(\s*(?:e|err|error)\s*\)/

// Drops console.error calls and mapper calls, so only other uses remain.
const withoutAllowedUses = (text: string) =>
  text
    .replace(/console\.error\([\s\S]*?\)\s*(?:\n|$)/g, "\n")
    .replace(/mapCheckoutError\([^)]*\)\.message/g, "")

describe("cart source guard", () => {
  it("scans the cart UI", () => {
    const rels = files.map((f) => f.rel)
    expect(rels).toContain("modules/cart/components/item/index.tsx")
    expect(rels).toContain("modules/common/components/delete-button/index.tsx")
    expect(rels).toContain("modules/products/components/product-actions/index.tsx")
    expect(rels).toContain("modules/store/components/store-hits/quick-add.tsx")
  })

  it("imports @lib/data/cart only by name (no namespace or default import)", () => {
    const offenders = files.filter((f) => WHOLE_MODULE_IMPORT.test(f.text))
    expect(offenders.map((f) => f.rel)).toEqual([])
    expect(WHOLE_MODULE_IMPORT.test('import * as c from "@lib/data/cart"')).toBe(true)
    expect(WHOLE_MODULE_IMPORT.test('import c from "@lib/data/cart"')).toBe(true)
    expect(WHOLE_MODULE_IMPORT.test('import { retrieveCart } from "@lib/data/cart"')).toBe(false)
  })

  it("returns no raw error text from the cart server code or the cart UI", () => {
    expect(libFiles.every((f) => f.text.length > 0)).toBe(true)
    const offenders = [...libFiles, ...files].filter((f) =>
      RAW_ERROR_TEXT.test(withoutAllowedUses(f.text))
    )
    expect(offenders.map((f) => f.rel)).toEqual([])
    expect(RAW_ERROR_TEXT.test(withoutAllowedUses("return e.message"))).toBe(true)
    expect(RAW_ERROR_TEXT.test(withoutAllowedUses("return String(e)"))).toBe(true)
  })

  it("imports no throwing cart mutation from @lib/data/cart", () => {
    const offenders = files.filter((f) =>
      Array.from(
        f.text.matchAll(
          /import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*["']@lib\/data\/cart["']/g
        )
      ).some((m) => THROWING_MUTATIONS.test(m[1]))
    )
    expect(offenders.map((f) => f.rel)).toEqual([])
  })

  it("renders no `.message` of a caught error except through the mapper", () => {
    const offenders = files.filter((f) =>
      /\.message\b/.test(
        f.text.replace(/mapCheckoutError\([^)]*\)\.message/g, "")
      )
    )
    expect(offenders.map((f) => f.rel)).toEqual([])
  })
})
