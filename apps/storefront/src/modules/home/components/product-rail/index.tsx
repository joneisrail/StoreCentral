import { ReactNode } from "react"

const ProductRail = ({ children }: { children: ReactNode }) => (
  <ul
    data-testid="product-rail"
    className="-mx-1 flex snap-x snap-mandatory scroll-px-1 gap-4 overflow-x-auto px-1 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>li]:min-w-0 [&>li]:shrink-0 [&>li]:basis-[70%] xsmall:[&>li]:basis-[45%] md:[&>li]:basis-[30%] [&>li]:snap-start small:mx-0 small:grid small:snap-none small:grid-cols-4 small:gap-x-6 small:gap-y-12 small:overflow-visible small:p-0 small:[&>li]:basis-auto"
  >
    {children}
  </ul>
)

export default ProductRail
