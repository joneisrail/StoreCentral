import { Metadata } from "next"

import { requireCustomerAuth } from "@lib/data/require-customer"
import SignedOutAccount from "@modules/account/templates/signed-out"

import { listWishlistAction } from "@lib/data/wishlist"
import WishlistGrid from "@modules/wishlist/components/wishlist-grid"

export const metadata: Metadata = {
  title: "Wishlist",
  description: "Products you have saved.",
}

export default async function WishlistPage(props: {
  params: Promise<{ countryCode: string }>
}) {
  if (!(await requireCustomerAuth())) {
    return <SignedOutAccount />
  }

  const { countryCode } = await props.params
  const result = await listWishlistAction()

  return (
    <div className="w-full" data-testid="wishlist-page-wrapper">
      <div className="mb-8 flex flex-col gap-y-4">
        <h1 className="font-serif font-light text-3xl text-charcoal">Wishlist</h1>
      </div>
      {result.ok ? (
        <WishlistGrid
          productIds={result.data.product_ids}
          countryCode={countryCode}
        />
      ) : (
        <p role="alert" className="text-base text-error">
          {result.error}
        </p>
      )}
    </div>
  )
}
