import { MiddlewareRoute, validateAndTransformBody } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

// Unknown keys (such as a client-sent customer_id) are stripped by zod; the
// routes only ever use req.auth_context.actor_id.
export const AddWishlistItemSchema = z.object({
  product_id: z.string().min(1),
})
export type AddWishlistItemSchema = z.infer<typeof AddWishlistItemSchema>

export const MergeWishlistSchema = z.object({
  product_ids: z.array(z.string().min(1)).max(100),
})
export type MergeWishlistSchema = z.infer<typeof MergeWishlistSchema>

export const wishlistMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/store/customers/me/wishlist",
    method: "POST",
    middlewares: [validateAndTransformBody(AddWishlistItemSchema)],
  },
  {
    matcher: "/store/customers/me/wishlist/merge",
    method: "POST",
    middlewares: [validateAndTransformBody(MergeWishlistSchema)],
  },
]
