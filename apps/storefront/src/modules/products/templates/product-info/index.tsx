import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { ReactNode } from "react"

type ProductInfoProps = {
  product: HttpTypes.StoreProduct
  brand: string | null
  brandHref: string | null
  summary?: ReactNode
  /** When false the description is left for the caller to place. */
  showDescription?: boolean
}

export const ProductDescription = ({
  product,
}: {
  product: HttpTypes.StoreProduct
}) =>
  product.description ? (
    <p
      className="max-w-prose whitespace-pre-line border-t border-line pt-6 font-sans text-base text-charcoal"
      data-testid="product-description"
    >
      {product.description}
    </p>
  ) : null

const ProductInfo = ({
  product,
  brand,
  brandHref,
  summary,
  showDescription = true,
}: ProductInfoProps) => {
  return (
    <div id="product-info">
      <div className="flex flex-col gap-y-3">
        {brand &&
          (brandHref ? (
            <LocalizedClientLink
              href={brandHref}
              className="w-fit text-xs uppercase tracking-[0.18em] text-gold-deep hover:underline small:text-sm"
              data-testid="product-brand"
            >
              {brand}
            </LocalizedClientLink>
          ) : (
            <span
              className="w-fit text-xs uppercase tracking-[0.18em] text-gold-deep small:text-sm"
              data-testid="product-brand"
            >
              {brand}
            </span>
          ))}
        <h1
          className="font-serif text-4xl font-light leading-[1.05] text-charcoal small:text-5xl"
          data-testid="product-title"
        >
          {product.title}
        </h1>

        {summary}

        {showDescription && <ProductDescription product={product} />}
      </div>
    </div>
  )
}

export default ProductInfo
