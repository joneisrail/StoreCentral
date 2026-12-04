import { ReactNode } from "react"

const ProductRail = ({ children }: { children: ReactNode }) => (
  <ul
    data-testid="product-rail"
    className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden small:grid small:snap-none small:grid-cols-2 small:gap-x-6 small:gap-y-12 small:overflow-visible small:pb-0 lg:grid-cols-4 [&>li]:min-w-0 [&>li]:shrink-0 [&>li]:basis-[70%] [&>li]:snap-start small:[&>li]:basis-auto"
  >
    {children}
  </ul>
)

export default ProductRail
