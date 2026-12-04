"use client"

import { useState } from "react"
import dynamic from "next/dynamic"
import { useParams } from "next/navigation"
import { ProductCardView } from "@modules/products/components/product-preview"
import WishlistButton from "@modules/wishlist/components/wishlist-button"
import type { CatalogHit } from "../../types"
import { getBadges } from "./get-badges"
import { hitPriceLabels } from "./price"
import QuickAdd from "./quick-add"
import type { CatalogView } from "./view-state"

// The dialog and its data fetch load on the first open, not with the listing.
const QuickView = dynamic(() => import("../quick-view"), { ssr: false })

type CatalogCardProps = {
  hit: CatalogHit
  currencyCode: string
  view: CatalogView
  /** Above the fold: load the image eagerly with high fetch priority. */
  priority?: boolean
}

const EyeIcon = () => (
  <svg
    aria-hidden="true"
    focusable="false"
    viewBox="0 0 24 24"
    width="20"
    height="20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
)

const CatalogCard = ({
  hit,
  currencyCode,
  view,
  priority = false,
}: CatalogCardProps) => {
  const title = hit.title ?? ""
  const href = `/products/${hit.handle}`
  const params = useParams()
  const countryCode = String(params?.countryCode ?? "")
  const [quickViewOpen, setQuickViewOpen] = useState(false)
  // Mounted on first open and kept, so the dialog can animate out.
  const [quickViewUsed, setQuickViewUsed] = useState(false)
  const canQuickView = hit.in_stock !== false && Boolean(hit.handle)

  return (
    <ProductCardView
      title={title}
      href={href}
      thumbnail={hit.thumbnail}
      brand={hit.brand?.[0]}
      layout={view}
      priority={priority}
      badges={getBadges(hit, currencyCode)}
      actions={
        <div className="flex flex-col gap-1">
          <WishlistButton productId={hit.objectID} />
          {canQuickView && (
            <button
              type="button"
              aria-label={`Quick view: ${title}`}
              data-testid="quick-view-trigger"
              onClick={() => {
                setQuickViewUsed(true)
                setQuickViewOpen(true)
              }}
              className={`flex h-11 w-11 items-center justify-center rounded-soft border border-line bg-paper text-charcoal hover:bg-ivory focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep ${
                view === "grid"
                  ? "motion-safe:transition-opacity small:[@media(hover:hover)]:opacity-0 small:group-hover/card:opacity-100 small:group-focus-within/card:opacity-100 small:focus-within:opacity-100"
                  : ""
              }`}
            >
              <EyeIcon />
            </button>
          )}
          {quickViewUsed && (
            <QuickView
              handle={hit.handle ?? ""}
              title={title}
              open={quickViewOpen}
              onClose={() => setQuickViewOpen(false)}
              countryCode={countryCode}
            />
          )}
        </div>
      }
      footer={
        <QuickAdd
          productId={hit.objectID}
          title={title}
          inStock={hit.in_stock}
          singleVariantId={hit.single_variant_id}
          href={href}
        />
      }
      {...hitPriceLabels(hit, currencyCode)}
    />
  )
}

export default CatalogCard
