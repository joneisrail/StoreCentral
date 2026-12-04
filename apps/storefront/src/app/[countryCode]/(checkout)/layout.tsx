import Image from "next/image"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ChevronDown from "@modules/common/icons/chevron-down"
import { getStoreName } from "@lib/util/store-name"

export default function CheckoutLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="w-full bg-paper relative small:min-h-screen">
      <div className="h-16 bg-paper border-b border-line">
        <nav aria-label="Checkout" className="flex h-full items-center content-container justify-between">
          <LocalizedClientLink
            href="/cart"
            className="text-small-semi text-charcoal flex min-h-[44px] items-center gap-x-2 uppercase flex-1 basis-0 hover:text-gold-deep focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep"
            data-testid="back-to-cart-link"
          >
            <ChevronDown className="rotate-90" size={16} />
            <span className="mt-px hidden small:block txt-compact-plus">
              Back to shopping cart
            </span>
            <span className="mt-px block small:hidden txt-compact-plus">
              Back
            </span>
          </LocalizedClientLink>
          <LocalizedClientLink
            href="/"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center text-charcoal hover:text-gold-deep focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep"
            data-testid="store-link"
          >
            <Image
              src="/brand/logo-gold.png"
              alt=""
              width={480}
              height={313}
              sizes="62px"
              priority
              className="h-10 w-auto shrink-0"
            />
            {/* The logo stands alone; the name stays in the DOM, visually
                hidden, as the link's accessible name. */}
            <span className="sr-only">{getStoreName()}</span>
          </LocalizedClientLink>
          <div className="flex-1 basis-0" />
        </nav>
      </div>
      <div className="relative" data-testid="checkout-container">{children}</div>
    </div>
  )
}
