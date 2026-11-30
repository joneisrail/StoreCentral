"use client"

import type { ReactNode } from "react"
import { useWishlistState } from "../wishlist-provider"

/**
 * One saved product on the wishlist page. Once the shopper's list is known
 * and no longer holds the product (they un-hearted the card) it leaves the
 * grid without a refresh. While the list is loading or failed it stays.
 */
export default function WishlistItem({
  productId,
  children,
}: {
  productId: string
  children: ReactNode
}) {
  const { ids, status, signedIn } = useWishlistState()
  if (signedIn && status === "ready" && !ids.includes(productId)) return null
  return <li>{children}</li>
}
