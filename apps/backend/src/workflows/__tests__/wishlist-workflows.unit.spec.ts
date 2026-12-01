import { filterExistingProductIds } from "../steps/wishlist-steps"
import { createWishlistStepsForTest } from "../steps/wishlist-steps"

function fakeProducts(existing: string[]) {
  return {
    listProducts: jest.fn(async (filter: { id: string[] }) =>
      filter.id.filter((id) => existing.includes(id)).map((id) => ({ id }))
    ),
  }
}

describe("filterExistingProductIds", () => {
  it("drops unknown ids silently", async () => {
    const products = fakeProducts(["prod_1"])
    expect(await filterExistingProductIds(products, ["prod_1", "prod_x"])).toEqual(["prod_1"])
  })

  it("drops unpublished ids (the query is limited to published products)", async () => {
    const listProducts = jest.fn(async (f: { id: string[]; status?: string }) =>
      f.status === "published" ? f.id.filter((i) => i !== "prod_draft").map((id) => ({ id })) : f.id.map((id) => ({ id }))
    )
    expect(
      await filterExistingProductIds({ listProducts } as any, ["prod_1", "prod_draft"])
    ).toEqual(["prod_1"])
  })

  it("dedupes ids", async () => {
    const products = fakeProducts(["prod_1"])
    expect(await filterExistingProductIds(products, ["prod_1", "prod_1"])).toEqual(["prod_1"])
    expect(products.listProducts.mock.calls[0][0]).toEqual({ id: ["prod_1"], status: "published" })
  })

  it("caps the input at 100 ids", async () => {
    const ids = Array.from({ length: 150 }, (_, i) => `prod_${i}`)
    const products = fakeProducts(ids)
    const out = await filterExistingProductIds(products, ids)
    expect(out).toHaveLength(100)
    expect(products.listProducts.mock.calls[0][0].id).toHaveLength(100)
  })

  it("does not query when there is nothing to check", async () => {
    const products = fakeProducts([])
    expect(await filterExistingProductIds(products, [])).toEqual([])
    expect(products.listProducts).not.toHaveBeenCalled()
  })
})

function fakeWishlist(initial: string[] = []) {
  const items = new Set(initial)
  return {
    items,
    listProductIds: jest.fn(async () => [...items]),
    addItems: jest.fn(async (_c: string, ids: string[]) => {
      let n = 0
      for (const id of new Set(ids)) {
        if (!items.has(id)) {
          items.add(id)
          n++
        }
      }
      return n
    }),
    removeItem: jest.fn(async (_c: string, id: string) => {
      items.delete(id)
    }),
  }
}

describe("wishlist step logic", () => {
  it("add of an unknown product adds nothing", async () => {
    const wl = fakeWishlist()
    const { add } = createWishlistStepsForTest(wl as any, fakeProducts(["prod_1"]))
    const out = await add({ customer_id: "cus_1", product_ids: ["prod_x"] })
    expect(out.result.added).toBe(0)
    expect(wl.items.size).toBe(0)
  })

  it("add of duplicates adds once and uses the given customer id", async () => {
    const wl = fakeWishlist()
    const { add } = createWishlistStepsForTest(wl as any, fakeProducts(["prod_1"]))
    const out = await add({ customer_id: "cus_1", product_ids: ["prod_1", "prod_1", "prod_x"] })
    expect(out.result.added).toBe(1)
    expect(wl.addItems).toHaveBeenCalledWith("cus_1", ["prod_1"])
  })

  it("compensating an add removes only the newly added ids", async () => {
    const wl = fakeWishlist(["prod_1"])
    const { add, undoAdd } = createWishlistStepsForTest(wl as any, fakeProducts(["prod_1", "prod_2"]))
    const out = await add({ customer_id: "cus_1", product_ids: ["prod_1", "prod_2"] })
    await undoAdd(out.compensation)
    expect([...wl.items]).toEqual(["prod_1"])
  })

  it("remove of an absent id leaves the list unchanged and compensates with nothing", async () => {
    const wl = fakeWishlist(["prod_1"])
    const { remove, undoRemove } = createWishlistStepsForTest(wl as any, fakeProducts([]))
    const out = await remove({ customer_id: "cus_1", product_id: "prod_9" })
    expect(out.result.removed).toBe(false)
    expect([...wl.items]).toEqual(["prod_1"])
    await undoRemove(out.compensation)
    expect(wl.addItems).not.toHaveBeenCalled()
  })

  it("compensating a removal re-adds the item", async () => {
    const wl = fakeWishlist(["prod_1"])
    const { remove, undoRemove } = createWishlistStepsForTest(wl as any, fakeProducts([]))
    const out = await remove({ customer_id: "cus_1", product_id: "prod_1" })
    expect(wl.items.size).toBe(0)
    await undoRemove(out.compensation)
    expect([...wl.items]).toEqual(["prod_1"])
  })
})
