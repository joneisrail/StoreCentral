import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { WISHLIST_MODULE } from "../../../../../../modules/wishlist"
import type WishlistModuleService from "../../../../../../modules/wishlist/service"
import addToWishlistWorkflow from "../../../../../../workflows/add-to-wishlist"
import { MergeWishlistSchema } from "../middlewares"

export async function POST(
  req: AuthenticatedMedusaRequest<MergeWishlistSchema>,
  res: MedusaResponse
) {
  const customer_id = req.auth_context.actor_id
  await addToWishlistWorkflow(req.scope).run({
    input: { customer_id, product_ids: req.validatedBody.product_ids },
  })
  const wishlist = req.scope.resolve<WishlistModuleService>(WISHLIST_MODULE)
  return res.json({ product_ids: await wishlist.listProductIds(customer_id) })
}
