import { planImport } from "../helpers/fragrance-csv"

const products = [
  { id: "p1", handle: "alpha", metadata: { source: "x", fragrance_family: ["Woody"] }, skus: ["SKU-1", "SKU-1B"] },
  { id: "p2", handle: "beta", metadata: null, skus: ["SKU-2"] },
  { id: "p3", handle: "gamma", metadata: {}, skus: ["DUP"] },
  { id: "p4", handle: "delta", metadata: {}, skus: ["DUP"] },
]

describe("planImport", () => {
  it("matches by sku case-insensitively or by handle", () => {
    const plan = planImport(
      [
        { sku: "sku-2", families: "Fresh; Citrus" },
        { sku: "", handle: "gamma", families: "oud" },
      ],
      products
    )
    expect(plan.updates).toEqual([
      { id: "p2", sku: "sku-2", handle: "beta", families: ["Fresh", "Citrus"], current: [] },
      { id: "p3", handle: "gamma", families: ["Oud"], current: [] },
    ])
    expect(plan.errors).toEqual([])
  })

  it("reports a sku on two products as ambiguous and skips it", () => {
    const plan = planImport([{ sku: "DUP", families: "Oud" }], products)
    expect(plan.updates).toEqual([])
    expect(plan.errors).toEqual([{ line: 2, message: expect.stringContaining("ambiguous") }])
  })

  it("lists unknown skus and unknown families without guessing", () => {
    const plan = planImport(
      [
        { sku: "NOPE", families: "Oud" },
        { sku: "SKU-2", families: "Musky; Oud" },
      ],
      products
    )
    expect(plan.unknownSkus).toEqual(["NOPE"])
    expect(plan.unknownFamilies).toEqual([{ line: 3, value: "Musky" }])
    expect(plan.updates.map((u) => u.families)).toEqual([["Oud"]])
  })

  it("counts unchanged products and does not update them", () => {
    const plan = planImport([{ sku: "SKU-1", families: "woody" }], products)
    expect(plan.updates).toEqual([])
    expect(plan.unchanged).toBe(1)
  })

  it("skips an empty families cell unless clearEmpty", () => {
    const rows = [{ sku: "SKU-1", families: "" }]
    expect(planImport(rows, products).updates).toEqual([])
    const cleared = planImport(rows, products, { clearEmpty: true })
    expect(cleared.updates).toEqual([
      { id: "p1", sku: "SKU-1", handle: "alpha", families: [], current: ["Woody"] },
    ])
  })

  it("never carries other metadata keys in the plan", () => {
    const plan = planImport([{ sku: "SKU-1", families: "Oud" }], products)
    expect(Object.keys(plan.updates[0]).sort()).toEqual(["current", "families", "handle", "id", "sku"])
  })

  it("reports a malformed row with its line number", () => {
    const plan = planImport([{ families: "Oud" }, { sku: "SKU-2", families: "Oud" }], products)
    expect(plan.errors).toEqual([{ line: 2, message: expect.stringContaining("sku or handle") }])
    expect(plan.updates).toHaveLength(1)
  })

  it("merges several rows (variants) for one product and reports conflicts", () => {
    const same = planImport(
      [{ sku: "SKU-1", families: "Oud" }, { sku: "SKU-1B", families: "oud" }],
      products
    )
    expect(same.updates).toHaveLength(1)
    expect(same.errors).toEqual([])

    const conflict = planImport(
      [{ sku: "SKU-1", families: "Oud" }, { sku: "SKU-1B", families: "Fresh" }],
      products
    )
    expect(conflict.updates).toEqual([])
    expect(conflict.errors).toEqual([{ line: 3, message: expect.stringContaining("conflict") }])
  })
})
