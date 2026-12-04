import {
  Skeleton,
  SkeletonImage,
  SkeletonText,
} from "@modules/common/components/skeleton"

import ProductRail from "../components/product-rail"

// Heights mirror product-section/index.tsx and product-preview:
// - header row: SectionHeader is a 65px block below lg and 57px from lg
//   (h2 + hairline), plus mb-8
// - cards are <li>s inside ProductRail, so the skeleton uses the same snap
//   rail below lg and the same 4x2 grid from lg as the real section
// - card: 4/5 image, mt-4, then a 2-line clamped title (text-base, 24px
//   lines = 48px), gap-y-1 (4px) and a price line (24px)
// - eight cards (the section fetches up to 8 products)
export const ProductSectionSkeleton = () => (
  <section
    className="content-container py-12 small:py-24"
    data-testid="product-section-skeleton"
  >
    <div className="mb-8 flex h-[65px] items-center justify-between gap-4 small:h-[57px]">
      <Skeleton className="h-6 w-48" />
    </div>
    <ProductRail>
      {Array.from({ length: 8 }, (_, i) => (
        <li key={i} className="min-w-0" data-testid="product-card-skeleton">
          <SkeletonImage ratio="4/5" />
          <div className="mt-4 flex min-w-0 flex-col gap-y-1">
            <div className="h-12">
              <SkeletonText lines={2} />
            </div>
            <div className="flex h-6 items-center">
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>
        </li>
      ))}
    </ProductRail>
  </section>
)

// Mirrors category-grid / brand-strip: SectionHeader (65px, 57px from lg) + mb-8, tiles with a 4/3
// image and a label row (py-4 around a 28px text-lg line = 60px) inside a
// 1px border.
export const TileSkeleton = ({
  variant = "category",
}: {
  variant?: "category" | "brand"
}) => (
  <section
    className="content-container py-12 small:py-24"
    data-testid="tile-skeleton"
  >
    <div className="mb-8 flex h-[65px] items-center small:h-[57px]">
      <Skeleton className="h-6 w-48" />
    </div>
    <div
      className={
        variant === "brand"
          ? "grid grid-cols-2 gap-4 small:grid-cols-4 lg:grid-cols-6"
          : "grid grid-cols-2 gap-4 small:grid-cols-3 lg:grid-cols-4"
      }
    >
      {Array.from({ length: variant === "brand" ? 6 : 4 }, (_, i) => (
        <div
          key={i}
          className="min-w-0 overflow-hidden rounded-soft border border-line"
        >
          <div className="aspect-[4/3] w-full">
            <Skeleton className="h-full w-full" />
          </div>
          <div className="flex h-[60px] items-center justify-center px-4">
            <Skeleton className="h-4 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  </section>
)

// Mirrors brand-ribbon: border-y (2px), py-2 (16px) around a 44px link row.
export const RibbonSkeleton = () => (
  <div
    className="flex h-[62px] w-full items-center justify-center border-y border-line"
    data-testid="ribbon-skeleton"
  >
    <Skeleton className="h-4 w-64 max-w-[70%]" />
  </div>
)

// Mirrors family-section: SectionHeader row, then 2/4-column tiles of
// a label line and a count line (measured 102px).
export const FamilySkeleton = () => (
  <section
    className="content-container py-12 small:py-24"
    data-testid="family-skeleton"
  >
    <div className="mb-8 flex h-[65px] items-center small:h-[57px]">
      <Skeleton className="h-6 w-48" />
    </div>
    <div className="grid grid-cols-2 gap-4 small:grid-cols-4">
      {Array.from({ length: 4 }, (_, i) => (
        <div
          key={i}
          className="flex h-[102px] items-center border border-line px-5"
        >
          <Skeleton className="h-4 w-2/3" />
        </div>
      ))}
    </div>
  </section>
)
