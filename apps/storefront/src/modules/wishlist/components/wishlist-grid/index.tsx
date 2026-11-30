import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { WISHLIST_EMPTY_TEXT } from "@lib/util/wishlist-text"
import WishlistItem from "../wishlist-item"
import ProductPreview from "@modules/products/components/product-preview"

/**
 * Saved products in the order they were saved, as the same cards the catalog
 * uses. Ids whose product no longer exists are skipped.
 */
export default async function WishlistGrid({
  productIds,
  countryCode,
}: {
  productIds: string[]
  countryCode: string
}) {
  const region = productIds.length > 0 ? await getRegion(countryCode) : null
  const found =
    region && productIds.length > 0
      ? (
          await listProducts({
            queryParams: {
              id: productIds,
              limit: Math.min(productIds.length, 100),
            },
            regionId: region.id,
          })
        ).response.products
      : []
  const byId = new Map(found.map((p) => [p.id, p]))
  const products = productIds.flatMap((id) => {
    const product = byId.get(id)
    return product ? [product] : []
  })

  if (!region || products.length === 0) {
    return (
      <p className="text-base text-warm-grey" data-testid="wishlist-empty">
        {WISHLIST_EMPTY_TEXT}
      </p>
    )
  }

  return (
    <ul
      className="grid grid-cols-2 gap-x-6 gap-y-8 small:grid-cols-3"
      data-testid="wishlist-grid"
    >
      {products.map((product) => (
        <WishlistItem key={product.id} productId={product.id}>
          <ProductPreview product={product} region={region} />
        </WishlistItem>
      ))}
    </ul>
  )
}
