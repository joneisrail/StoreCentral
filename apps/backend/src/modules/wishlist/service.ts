import { MedusaService } from "@medusajs/framework/utils"
import WishlistItem from "./models/wishlist-item"

class WishlistModuleService extends MedusaService({
  WishlistItem,
}) {
  async listProductIds(customerId: string, limit = 200): Promise<string[]> {
    const rows = await this.listWishlistItems(
      { customer_id: customerId },
      { order: { created_at: "DESC", id: "DESC" }, take: limit }
    )
    return rows.map((row) => row.product_id)
  }

  /** Idempotent. Returns how many products were newly added. */
  async addItems(customerId: string, productIds: string[]): Promise<number> {
    const unique = [...new Set(productIds)]
    if (!unique.length) {
      return 0
    }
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

  /** Absent items are not an error. */
  async removeItem(customerId: string, productId: string): Promise<void> {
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
