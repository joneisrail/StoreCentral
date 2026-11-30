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

describe("cart source guard", () => {
  it("scans the cart UI", () => {
    const rels = files.map((f) => f.rel)
    expect(rels).toContain("modules/cart/components/item/index.tsx")
    expect(rels).toContain("modules/common/components/delete-button/index.tsx")
    expect(rels).toContain("modules/products/components/product-actions/index.tsx")
    expect(rels).toContain("modules/store/components/store-hits/quick-add.tsx")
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
