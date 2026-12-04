import { WISHLIST_EMPTY_TEXT } from "@lib/util/wishlist-text"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

/** The wishlist's empty state: the fixed empty text and a way back to the shop. */
export default function WishlistEmpty() {
  return (
    <div
      className="flex flex-col items-start gap-y-2 border-t border-line pt-8"
      data-testid="wishlist-empty"
    >
      <p className="font-serif font-light text-xl text-warm-grey">
        {WISHLIST_EMPTY_TEXT}
      </p>
      <LocalizedClientLink
        href="/store"
        className="inline-flex min-h-[44px] items-center rounded-soft text-charcoal underline underline-offset-4 hover:text-gold-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"
      >
        Start shopping
      </LocalizedClientLink>
    </div>
  )
}
