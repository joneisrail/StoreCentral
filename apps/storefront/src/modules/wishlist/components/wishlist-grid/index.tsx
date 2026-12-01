import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import {
  WISHLIST_LIST_CAP,
  WISHLIST_PRODUCT_CHUNK,
} from "@lib/util/wishlist-limits"
import { WISHLIST_EMPTY_TEXT } from "@lib/util/wishlist-text"
import WishlistItem from "../wishlist-item"
import WishlistList from "../wishlist-list"
import ProductPreview from "@modules/products/components/product-preview"

/**
 * Saved products in the order they were saved, as the same cards the catalog
 * uses. Ids whose product no longer exists are skipped.
 */
export default async function WishlistGrid({
  productIds: allIds,
  countryCode,
}: {
  productIds: string[]
  countryCode: string
}) {
  // Ids arrive newest first; keep the newest the backend can list and fetch
  // their products in chunks the Store API can answer in full.
  const productIds = allIds.slice(0, WISHLIST_LIST_CAP)
  const region = productIds.length > 0 ? await getRegion(countryCode) : null
  const chunks: string[][] = []
  for (let i = 0; i < productIds.length; i += WISHLIST_PRODUCT_CHUNK) {
    chunks.push(productIds.slice(i, i + WISHLIST_PRODUCT_CHUNK))
  }
  const found = region
    ? (
        await Promise.all(
          chunks.map((ids) =>
            listProducts({
              queryParams: { id: ids, limit: ids.length },
              regionId: region.id,
            })
          )
        )
      ).flatMap((r) => r.response.products)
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
    <WishlistList productIds={products.map((p) => p.id)}>
      {products.map((product) => (
        <WishlistItem key={product.id} productId={product.id}>
          <ProductPreview product={product} region={region} />
        </WishlistItem>
      ))}
    </WishlistList>
  )
}
