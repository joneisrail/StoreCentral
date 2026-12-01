import { checkColumns, planImport, unknownSkuWarning } from "../helpers/fragrance-csv"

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

  it("lists unknown skus and skips a whole row with an unknown family", () => {
    const plan = planImport(
      [
        { sku: "NOPE", families: "Oud" },
        { sku: "SKU-1", families: "Wodoy; Oud" },
      ],
      products
    )
    expect(plan.unknownSkus).toEqual(["NOPE"])
    expect(plan.unknownFamilies).toEqual([{ line: 3, value: "Wodoy" }])
    expect(plan.updates).toEqual([])
    expect(plan.unchanged).toBe(0)
    expect(plan.errors).toEqual([{ line: 3, message: expect.stringContaining('"Wodoy"') }])
  })

  it("skips a row whose sku and handle name different products", () => {
    const plan = planImport([{ sku: "SKU-1", handle: "beta", families: "Oud" }], products)
    expect(plan.updates).toEqual([])
    expect(plan.errors).toEqual([{ line: 2, message: expect.stringContaining("different product") }])
  })

  it("warns about unknown skus only above 20% and at least 5", () => {
    expect(unknownSkuWarning(10, 4)).toBeNull()
    expect(unknownSkuWarning(100, 20)).toBeNull()
    expect(unknownSkuWarning(20, 5)).toContain("25%")
    expect(unknownSkuWarning(20, 5)).toContain("Text")
  })

  it("checks the CSV columns", () => {
    expect(checkColumns([])).toContain("no data rows")
    expect(checkColumns([{ sku: "a" }])).toContain("families")
    expect(checkColumns([{ families: "x" }])).toContain("neither")
    expect(checkColumns([{ handle: "a", families: "x" }])).toBeNull()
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

describe("planImport whole-product skips", () => {
  const sibling = [
    { id: "q1", handle: "omega", metadata: {}, skus: ["Q-A", "Q-B"] },
  ]

  it("skips every row of a product when one row has an unknown family", () => {
    const plan = planImport(
      [
        { sku: "Q-A", families: "Woody; Leathery" },
        { sku: "Q-B", families: "Woody" },
      ],
      sibling
    )
    expect(plan.updates).toEqual([])
    expect(plan.errors.map((e) => e.line)).toEqual([2, 3])
    expect(plan.errors[0].message).toContain("product left unchanged")
    expect(plan.errors[1].message).toContain("product is left unchanged")
  })

  it("skips a sibling row that comes before the unknown-family row", () => {
    const plan = planImport(
      [
        { sku: "Q-B", families: "Woody" },
        { sku: "Q-A", families: "Leathery" },
      ],
      sibling
    )
    expect(plan.updates).toEqual([])
    expect(plan.errors.map((e) => e.line)).toEqual([2, 3])
  })

  it("an ambiguous sku leaves the products it could mean unchanged, other rows included", () => {
    const shared = [
      { id: "a", handle: "a", metadata: {}, skus: ["DUP", "A-ONLY"] },
      { id: "b", handle: "b", metadata: {}, skus: ["DUP"] },
    ]
    const plan = planImport(
      [
        { sku: "DUP", families: "Oud" },
        { sku: "A-ONLY", families: "Woody" },
      ],
      shared
    )
    expect(plan.updates).toEqual([])
    expect(plan.errors.map((e) => e.line)).toEqual([2, 3])
    expect(plan.errors[0].message).toContain("left unchanged")
  })

  it("a sku/handle mismatch leaves both products unchanged, other rows included", () => {
    const plan = planImport(
      [
        { sku: "SKU-1", handle: "beta", families: "Oud" },
        { sku: "SKU-1B", families: "Woody" },
        { sku: "SKU-2", families: "Fresh" },
      ],
      products
    )
    expect(plan.updates).toEqual([])
    expect(plan.errors.map((e) => e.line)).toEqual([2, 3, 4])
    expect(plan.errors[0].message).toContain("both products left unchanged")
  })

  it("ignores one leading quote on sku and handle (the export's formula guard)", () => {
    const plan = planImport(
      [
        { sku: "'sku-2", families: "Fresh" },
        { sku: "", handle: "'gamma", families: "oud" },
        { sku: "''SKU-1", families: "oud" },
      ],
      products
    )
    expect(plan.updates.map((u) => u.id)).toEqual(["p2", "p3"])
    expect(plan.unknownSkus).toEqual(["'SKU-1"])
  })
})
