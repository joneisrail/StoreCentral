import { Metadata } from "next"

import { listWishlistAction } from "@lib/data/wishlist"
import WishlistGrid from "@modules/wishlist/components/wishlist-grid"

export const metadata: Metadata = {
  title: "Wishlist",
  description: "Products you have saved.",
}

export default async function WishlistPage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const result = await listWishlistAction()

  return (
    <div className="w-full" data-testid="wishlist-page-wrapper">
      <div className="mb-8 flex flex-col gap-y-4">
        <h1 className="font-serif text-2xl text-charcoal">Wishlist</h1>
      </div>
      {result.ok ? (
        <WishlistGrid
          productIds={result.data.product_ids}
          countryCode={countryCode}
        />
      ) : (
        <p role="alert" className="text-base text-charcoal">
          {result.error}
        </p>
      )}
    </div>
  )
}
