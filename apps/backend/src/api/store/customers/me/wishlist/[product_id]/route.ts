import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { WISHLIST_MODULE } from "../../../../../../modules/wishlist"
import type WishlistModuleService from "../../../../../../modules/wishlist/service"
import removeFromWishlistWorkflow from "../../../../../../workflows/remove-from-wishlist"

export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const customer_id = req.auth_context.actor_id
  await removeFromWishlistWorkflow(req.scope).run({
    input: { customer_id, product_id: req.params.product_id },
  })
  const wishlist = req.scope.resolve<WishlistModuleService>(WISHLIST_MODULE)
  return res.json({ product_ids: await wishlist.listProductIds(customer_id) })
}
