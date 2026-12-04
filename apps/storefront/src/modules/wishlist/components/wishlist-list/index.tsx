"use client"

import type { ReactNode } from "react"
import WishlistEmpty from "../wishlist-empty"
import { useWishlistState } from "../wishlist-provider"

/**
 * The wishlist grid. Once the shopper's list is known and holds none of the
 * rendered products (the last card was un-hearted) the empty text replaces
 * the grid without a reload.
 */
export default function WishlistList({
  productIds,
  children,
}: {
  productIds: string[]
  children: ReactNode
}) {
  const { ids, status, signedIn } = useWishlistState()
  const none =
    signedIn && status === "ready" && !productIds.some((id) => ids.includes(id))
  if (none) {
    return <WishlistEmpty />
  }
  return (
    <ul
      className="grid grid-cols-2 gap-x-6 gap-y-8 small:grid-cols-3"
      data-testid="wishlist-grid"
    >
      {children}
    </ul>
  )
}
