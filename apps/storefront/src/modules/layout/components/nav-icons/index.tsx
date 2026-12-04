"use client"

import { Heart, User } from "@medusajs/icons"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useWishlistState } from "@modules/wishlist/components/wishlist-provider"

const iconLink =
  "relative flex min-h-[44px] min-w-[44px] items-center justify-center text-charcoal hover:text-gold-deep motion-safe:transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep"

/** Number of saved products; 0 until the wishlist provider has loaded. */
export const useWishlistCount = () => useWishlistState().ids.length

export function WishlistLink({ className = "" }: { className?: string }) {
  const count = useWishlistCount()

  return (
    <LocalizedClientLink
      href="/account/wishlist"
      className={`${iconLink} ${className}`.trim()}
      aria-label={count > 0 ? `Wishlist, ${count} saved` : "Wishlist"}
      data-testid="nav-wishlist-link"
    >
      <Heart aria-hidden="true" />
      {count > 0 && (
        <span
          className="absolute right-0 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-charcoal px-1 text-[10px] leading-none text-ivory"
          data-testid="nav-wishlist-count"
          aria-hidden="true"
        >
          {count}
        </span>
      )}
    </LocalizedClientLink>
  )
}

export function AccountLink({ className = "" }: { className?: string }) {
  return (
    <LocalizedClientLink
      href="/account"
      className={`${iconLink} ${className}`.trim()}
      aria-label="Account"
      data-testid="nav-account-link"
    >
      <User aria-hidden="true" />
    </LocalizedClientLink>
  )
}
