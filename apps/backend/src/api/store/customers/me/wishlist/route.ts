import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { WISHLIST_MODULE } from "../../../../../modules/wishlist"
import type WishlistModuleService from "../../../../../modules/wishlist/service"
import addToWishlistWorkflow from "../../../../../workflows/add-to-wishlist"
import { AddWishlistItemSchema } from "./middlewares"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const wishlist = req.scope.resolve<WishlistModuleService>(WISHLIST_MODULE)
  const product_ids = await wishlist.listProductIds(req.auth_context.actor_id)
  return res.json({ product_ids })
}

export async function POST(
  req: AuthenticatedMedusaRequest<AddWishlistItemSchema>,
  res: MedusaResponse
) {
  const customer_id = req.auth_context.actor_id
  await addToWishlistWorkflow(req.scope).run({
    input: { customer_id, product_ids: [req.validatedBody.product_id] },
  })
  const wishlist = req.scope.resolve<WishlistModuleService>(WISHLIST_MODULE)
  return res.json({ product_ids: await wishlist.listProductIds(customer_id) })
}
