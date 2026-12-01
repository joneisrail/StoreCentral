import { MedusaService } from "@medusajs/framework/utils"
import WishlistItem from "./models/wishlist-item"

function assertCustomerId(customerId: unknown): asserts customerId is string {
  if (typeof customerId !== "string" || customerId.trim() === "") {
    throw new Error("wishlist: customerId must be a non-empty string")
  }
}

function isUniqueViolation(err: any): boolean {
  return (
    err?.code === "23505" ||
    err?.type === "duplicate_error" ||
    err?.name === "UniqueConstraintViolationException" ||
    /duplicate key|unique constraint|already exists/i.test(err?.message ?? "")
  )
}

class WishlistModuleService extends MedusaService({
  WishlistItem,
}) {
  async listProductIds(customerId: string, limit = 200): Promise<string[]> {
    assertCustomerId(customerId)
    if (!Number.isInteger(limit) || limit < 1) {
      throw new Error("wishlist: limit must be an integer >= 1")
    }
    const rows = await this.listWishlistItems(
      { customer_id: customerId },
      { order: { created_at: "DESC", id: "DESC" }, take: limit }
    )
    return rows.map((row) => row.product_id)
  }

  /** Idempotent, also under concurrency. Returns how many products this call added. */
  async addItems(customerId: string, productIds: string[]): Promise<number> {
    assertCustomerId(customerId)
    const unique = [...new Set(productIds)]
    if (!unique.length) {
      return 0
    }
    const attempt = async (): Promise<number> => {
      const existing = await this.listWishlistItems(
        { customer_id: customerId, product_id: unique },
        { select: ["product_id"], take: unique.length }
      )
      const have = new Set(existing.map((row) => row.product_id))
      const toCreate = unique.filter((id) => !have.has(id))
      if (toCreate.length) {
        await this.createWishlistItems(
          toCreate.map((product_id) => ({ customer_id: customerId, product_id }))
        )
      }
      return toCreate.length
    }
    try {
      return await attempt()
    } catch (err) {
      if (!isUniqueViolation(err)) {
        throw err
      }
      // A concurrent request inserted the same product; re-read and retry once.
      return await attempt()
    }
  }

  /** Absent items are not an error. */
  async removeItem(customerId: string, productId: string): Promise<void> {
    assertCustomerId(customerId)
    const rows = await this.listWishlistItems(
      { customer_id: customerId, product_id: productId },
      { select: ["id"] }
    )
    if (rows.length) {
      await this.softDeleteWishlistItems(rows.map((row) => row.id))
    }
  }
}

export default WishlistModuleService
