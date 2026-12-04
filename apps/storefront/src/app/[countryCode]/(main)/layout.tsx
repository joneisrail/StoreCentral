import { Metadata } from "next"

import { homepageContent } from "@lib/content/homepage"
import { listCartOptions, retrieveCart } from "@lib/data/cart"
import { retrieveCustomer } from "@lib/data/customer"
import { getBaseURL } from "@lib/util/env"
import { StoreCartShippingOption } from "@medusajs/types"
import AnnouncementBar from "@modules/home/components/announcement-bar"
import CartMismatchBanner from "@modules/layout/components/cart-mismatch-banner"
import BottomBar from "@modules/layout/components/bottom-bar"
import Footer from "@modules/layout/templates/footer"
import Nav from "@modules/layout/templates/nav"
import { WishlistProvider } from "@modules/wishlist/components/wishlist-provider"
import FreeShippingPriceNudge from "@modules/shipping/components/free-shipping-price-nudge"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
}

export default async function PageLayout(props: {
  children: React.ReactNode
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const customer = await retrieveCustomer()
  const cart = await retrieveCart()
  let shippingOptions: StoreCartShippingOption[] = []

  if (cart) {
    const { shipping_options } = await listCartOptions()

    shippingOptions = shipping_options
  }

  const cartCount =
    cart?.items?.reduce((acc, item) => acc + item.quantity, 0) || 0

  return (
    <>
      {homepageContent.announcement && (
        <AnnouncementBar {...homepageContent.announcement} />
      )}
      <WishlistProvider signedIn={!!customer} customerId={customer?.id ?? null}>
        <Nav countryCode={countryCode} />
        {customer && cart && (
          <CartMismatchBanner customer={customer} cart={cart} />
        )}

        {cart && (
          <FreeShippingPriceNudge
            variant="popup"
            cart={cart}
            shippingOptions={shippingOptions}
          />
        )}
        <div className="pb-[calc(var(--bottom-bar-h)+env(safe-area-inset-bottom))] small:pb-0">
          {props.children}
          <Footer />
        </div>
        <BottomBar cartCount={cartCount} />
      </WishlistProvider>
    </>
  )
}
