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

type DescriptionBlock =
  | { kind: "list"; items: string[] }
  | { kind: "text"; lines: string[] }

/** Groups "- " lines into lists and other non-blank lines into paragraphs. */
const parseDescription = (description: string): DescriptionBlock[] => {
  const blocks: DescriptionBlock[] = []
  let current: DescriptionBlock | null = null
  for (const raw of description.split("\n")) {
    const trimmed = raw.trim()
    if (!trimmed) {
      current = null
      continue
    }
    if (trimmed.startsWith("- ")) {
      const item = trimmed.slice(2).trim()
      if (current?.kind === "list") {
        current.items.push(item)
      } else {
        current = { kind: "list", items: [item] }
        blocks.push(current)
      }
    } else if (current?.kind === "text") {
      current.lines.push(raw)
    } else {
      current = { kind: "text", lines: [raw] }
      blocks.push(current)
    }
  }
  return blocks
}

export const ProductDescription = ({
  product,
}: {
  product: HttpTypes.StoreProduct
}) => {
  if (!product.description) {
    return null
  }
  const blocks = parseDescription(product.description)
  return (
    <div
      className="flex max-w-prose flex-col gap-3 border-t border-line pt-6 font-sans text-base text-charcoal"
      data-testid="product-description"
    >
      {blocks.map((block, i) =>
        block.kind === "list" ? (
          <ul key={i} className="list-disc space-y-1 pl-5">
            {block.items.map((item, j) => (
              <li key={j}>{item}</li>
            ))}
          </ul>
        ) : (
          <p key={i} className="whitespace-pre-line">
            {block.lines.join("\n")}
          </p>
        )
      )}
    </div>
  )
}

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
