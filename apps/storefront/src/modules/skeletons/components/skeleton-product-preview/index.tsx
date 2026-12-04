import { Container } from "@modules/common/components/ui"

type SkeletonProductPreviewProps = {
  /** "catalog" mirrors the loaded catalog card: brand, title, price, footer. */
  variant?: "default" | "catalog"
  view?: "grid" | "list"
}

const SkeletonProductPreview = ({
  variant = "default",
  view = "grid",
}: SkeletonProductPreviewProps) => {
  if (variant === "catalog") {
    const isList = view === "list"

    return (
      <div
        aria-hidden="true"
        data-testid="skeleton-catalog-card"
        className="motion-safe:animate-pulse"
      >
        <div className={isList ? "flex items-start gap-4" : undefined}>
          <div
            className={`aspect-[4/5] rounded-soft border border-line bg-paper ${
              isList ? "w-2/5 shrink-0" : "w-full"
            }`}
          />
          <div
            className={
              isList
                ? "flex min-w-0 flex-1 flex-col gap-y-1"
                : "mt-4 flex flex-col gap-y-1"
            }
          >
            <div data-testid="skeleton-brand" className="h-4 w-1/3 bg-line" />
            <div data-testid="skeleton-title" className="h-12 w-4/5 bg-line" />
            <div data-testid="skeleton-price" className="h-6 w-1/4 bg-line" />
          </div>
        </div>
        <div
          data-testid="skeleton-footer"
          className={`mt-2 h-11 bg-line ${
            isList ? "sm:ml-[calc(40%+1rem)]" : ""
          }`}
        />
      </div>
    )
  }

  return (
    <div className="motion-safe:animate-pulse">
      <Container className="aspect-[4/5] w-full bg-line" />
      <div className="flex justify-between text-base-regular mt-2">
        <div className="w-2/5 h-6 bg-line"></div>
        <div className="w-1/5 h-6 bg-line"></div>
      </div>
    </div>
  )
}

export default SkeletonProductPreview
