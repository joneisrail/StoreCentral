import path from "path"
import { moduleIntegrationTestRunner } from "@medusajs/test-utils"
import WishlistModuleService from "../service"

moduleIntegrationTestRunner<WishlistModuleService>({
  moduleName: "wishlist",
  resolve: path.resolve(__dirname, ".."),
  testSuite: ({ service }) => {
    describe("WishlistModuleService", () => {
      it("adding the same product twice stores one row", async () => {
        expect(await service.addItems("cus_1", ["prod_1"])).toBe(1)
        expect(await service.addItems("cus_1", ["prod_1"])).toBe(0)
        const rows = await service.listWishlistItems({ customer_id: "cus_1" })
        expect(rows).toHaveLength(1)
      })

      it("addItems dedupes the input and returns the newly added count", async () => {
        await service.addItems("cus_1", ["prod_1"])
        const added = await service.addItems("cus_1", [
          "prod_1",
          "prod_2",
          "prod_2",
          "prod_3",
        ])
        expect(added).toBe(2)
        const rows = await service.listWishlistItems({ customer_id: "cus_1" })
        expect(rows).toHaveLength(3)
      })

      it("listProductIds returns only that customer's ids, newest first, capped", async () => {
        await service.addItems("cus_1", ["prod_a"])
        await service.addItems("cus_2", ["prod_x"])
        await service.addItems("cus_1", ["prod_b"])
        await service.addItems("cus_1", ["prod_c"])
        expect(await service.listProductIds("cus_1")).toEqual([
          "prod_c",
          "prod_b",
          "prod_a",
        ])
        expect(await service.listProductIds("cus_1", 2)).toEqual([
          "prod_c",
          "prod_b",
        ])
        expect(await service.listProductIds("cus_2")).toEqual(["prod_x"])
      })

      it("removeItem ignores absent and other customers' items", async () => {
        await service.addItems("cus_1", ["prod_1"])
        await expect(service.removeItem("cus_2", "prod_1")).resolves.toBeUndefined()
        await expect(service.removeItem("cus_1", "prod_zzz")).resolves.toBeUndefined()
        expect(await service.listProductIds("cus_1")).toEqual(["prod_1"])
        await service.removeItem("cus_1", "prod_1")
        expect(await service.listProductIds("cus_1")).toEqual([])
      })

      it("a soft-deleted item can be re-added", async () => {
        await service.addItems("cus_1", ["prod_1"])
        const [row] = await service.listWishlistItems({ customer_id: "cus_1" })
        await service.softDeleteWishlistItems([row.id])
        expect(await service.listProductIds("cus_1")).toEqual([])
        expect(await service.addItems("cus_1", ["prod_1"])).toBe(1)
        expect(await service.listProductIds("cus_1")).toEqual(["prod_1"])
      })

      it("concurrent addItems of the same product stores one row without throwing", async () => {
        const results = await Promise.all([
          service.addItems("cus_1", ["prod_1", "prod_2"]),
          service.addItems("cus_1", ["prod_1", "prod_2"]),
        ])
        expect(results[0] + results[1]).toBe(2)
        expect(await service.listWishlistItems({ customer_id: "cus_1" })).toHaveLength(2)
      })

      it("addItems retries once when another request wins the race after the read", async () => {
        const svc = service as any
        // `service` is a wrapper, so patch the class prototype the real instance uses.
        const proto = WishlistModuleService.prototype as any
        const realList = proto.listWishlistItems
        const hadOwn = Object.prototype.hasOwnProperty.call(proto, "listWishlistItems")
        let first = true
        proto.listWishlistItems = async function (this: any, ...args: any[]) {
          const out = await realList.apply(this, args)
          if (first) {
            first = false
            await svc.createWishlistItems([
              { customer_id: "cus_1", product_id: "prod_1" },
            ])
          }
          return out
        }
        let added: number
        try {
          added = await service.addItems("cus_1", ["prod_1"])
        } finally {
          if (hadOwn) {
            proto.listWishlistItems = realList
          } else {
            delete proto.listWishlistItems
          }
        }
        expect(added).toBe(0)
        expect(await service.listWishlistItems({ customer_id: "cus_1" })).toHaveLength(1)
      })

      it("rejects an empty or non-string customerId", async () => {
        for (const bad of ["", "  ", undefined, null, 5] as any[]) {
          await expect(service.listProductIds(bad)).rejects.toThrow(/customerId/)
          await expect(service.addItems(bad, ["p"])).rejects.toThrow(/customerId/)
          await expect(service.removeItem(bad, "p")).rejects.toThrow(/customerId/)
        }
      })

      it("rejects an invalid limit instead of defaulting", async () => {
        for (const bad of [0, -1, 1.5, NaN, "5", null] as any[]) {
          await expect(service.listProductIds("cus_1", bad)).rejects.toThrow(/limit/)
        }
      })
    })
  },
})
