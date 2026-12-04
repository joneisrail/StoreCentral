import { Suspense } from "react"

import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import RefinementList from "@modules/store/components/refinement-list"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import ViewToggleLinks from "@modules/store/components/view-toggle/view-toggle-links"
import type { CatalogView } from "@modules/store/components/store-hits/view-state"
import PaginatedProducts from "@modules/store/templates/paginated-products"
import { HttpTypes } from "@medusajs/types"
import { OptionValueIds } from "@lib/util/product-option-filters"

export default function CollectionTemplate({
  sortBy,
  collection,
  page,
  countryCode,
  optionValueIds,
  view = "grid",
  viewHrefs,
}: {
  sortBy?: SortOptions
  collection: HttpTypes.StoreCollection
  page?: string
  countryCode: string
  optionValueIds?: OptionValueIds
  view?: CatalogView
  viewHrefs: Record<CatalogView, string>
}) {
  const pageNumber = page ? parseInt(page) : 1
  const sort = sortBy || "created_at"

  return (
    <div className="flex flex-col small:flex-row small:items-start py-6 content-container">
      <RefinementList sortBy={sort} hideOptionsPicker />
      <div className="w-full">
        <div className="mb-8">
          <h1
            data-testid="collection-page-title"
            className="font-serif text-3xl font-light text-charcoal small:text-4xl"
          >
            {collection.title}
          </h1>
        </div>
        <div className="mb-6 flex justify-end border-y border-line py-3">
          <ViewToggleLinks view={view} hrefs={viewHrefs} />
        </div>
        <Suspense
          fallback={
            <SkeletonProductGrid
              numberOfProducts={collection.products?.length}
            />
          }
        >
          <PaginatedProducts
            sortBy={sort}
            page={pageNumber}
            collectionId={collection.id}
            countryCode={countryCode}
            optionValueIds={optionValueIds}
            view={view}
          />
        </Suspense>
      </div>
    </div>
  )
}
