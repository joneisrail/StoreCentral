import { getProductPrice } from "@lib/util/get-product-price"
import { HttpTypes } from "@medusajs/types"
import { ProductCardView } from "@modules/products/components/product-preview"

import ProductRail from "../product-rail"
import Reveal from "../reveal"
import SectionHeader from "../section-header"

const ProductSection = ({
  title,
  viewAllHref,
  products,
}: {
  title: string
  viewAllHref?: string
  products: HttpTypes.StoreProduct[]
}) => {
  if (!products.length) {
    return null
  }

  return (
    <Reveal>
      <section className="content-container py-12 small:py-24">
        <SectionHeader title={title} href={viewAllHref} />
        <ProductRail>
          {products.map((product) => {
            const { cheapestPrice } = getProductPrice({ product })
            return (
              <li key={product.id} className="min-w-0">
                <ProductCardView
                  title={product.title ?? ""}
                  href={`/products/${product.handle}`}
                  thumbnail={product.thumbnail || product.images?.[0]?.url}
                  priceLabel={cheapestPrice?.calculated_price}
                  originalPriceLabel={
                    cheapestPrice?.price_type === "sale"
                      ? cheapestPrice.original_price
                      : null
                  }
                />
              </li>
            )
          })}
        </ProductRail>
      </section>
    </Reveal>
  )
}

export default ProductSection
