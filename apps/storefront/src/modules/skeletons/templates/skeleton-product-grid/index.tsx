import repeat from "@lib/util/repeat"
import SkeletonProductPreview from "@modules/skeletons/components/skeleton-product-preview"
import { gridClasses } from "@modules/store/templates/view-links"

type SkeletonProductGridProps = {
  numberOfProducts?: number
  /** "catalog" renders cards shaped like the loaded catalog card. */
  variant?: "default" | "catalog"
  view?: "grid" | "list"
}

const SkeletonProductGrid = ({
  numberOfProducts = 8,
  variant = "default",
  view = "grid",
}: SkeletonProductGridProps) => {
  const classes =
    variant === "catalog"
      ? `${gridClasses(view)} flex-1`
      : "grid grid-cols-2 small:grid-cols-3 medium:grid-cols-4 gap-x-6 gap-y-8 flex-1"

  return (
    <ul className={classes} data-testid="products-list-loader">
      {repeat(numberOfProducts).map((index) => (
        <li key={index}>
          <SkeletonProductPreview variant={variant} view={view} />
        </li>
      ))}
    </ul>
  )
}

export default SkeletonProductGrid
