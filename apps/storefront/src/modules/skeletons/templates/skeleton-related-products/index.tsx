import repeat from "@lib/util/repeat"
import SkeletonProductPreview from "@modules/skeletons/components/skeleton-product-preview"

// Mirrors the loaded section: SectionHeader (mb-8, title, hairline) and a
// ProductRail with up to 8 cards (one swipe row below 1024px, two rows of 4
// above). Related cards have no footer, so the skeleton footer is hidden.
const SkeletonRelatedProducts = () => {
  return (
    <div
      aria-hidden="true"
      data-testid="skeleton-related-products"
      className="product-page-constraint"
    >
      <div className="mb-8">
        <div className="h-9 w-64 max-w-full bg-line motion-safe:animate-pulse small:h-10" />
        <span className="mt-4 block h-px w-12 bg-line" />
      </div>
      <ul
        data-testid="skeleton-related-rail"
        className="-mx-1 flex gap-4 overflow-hidden px-1 py-1 [&>li]:min-w-0 [&>li]:shrink-0 [&>li]:basis-[70%] xsmall:[&>li]:basis-[45%] md:[&>li]:basis-[30%] small:mx-0 small:grid small:grid-cols-4 small:gap-x-6 small:gap-y-12 small:p-0 small:[&>li]:basis-auto [&_[data-testid=skeleton-footer]]:hidden"
      >
        {repeat(8).map((index) => (
          <li key={index}>
            <SkeletonProductPreview variant="catalog" />
          </li>
        ))}
      </ul>
    </div>
  )
}

export default SkeletonRelatedProducts
