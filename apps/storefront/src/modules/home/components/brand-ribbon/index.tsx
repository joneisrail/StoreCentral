import type { TileCategory } from "@lib/data/homepage"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const LINK_CLASS =
  "inline-flex min-h-[44px] items-center px-5 font-serif text-xl italic text-charcoal transition-colors hover:text-gold-deep motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"

const Glyph = ({ className = "" }: { className?: string }) => (
  <span aria-hidden="true" className={`text-xs text-gold-deep ${className}`}>
    ◆
  </span>
)

const BrandList = ({
  brands,
  copy,
  animated,
}: {
  brands: TileCategory[]
  copy?: boolean
  animated: boolean
}) => (
  <ul
    aria-hidden={copy ? "true" : undefined}
    data-testid={copy ? "brand-ribbon-copy" : "brand-ribbon-list"}
    className={
      animated
        ? `flex flex-none items-center ${
            copy
              ? "motion-reduce:hidden"
              : "motion-reduce:flex-wrap motion-reduce:justify-center"
          }`
        : "flex flex-wrap items-center justify-center"
    }
  >
    {brands.map((brand, i) => {
      const last = i === brands.length - 1
      return (
        <li key={brand.id} className="flex flex-none items-center">
          <LocalizedClientLink
            href={`/categories/${brand.handle}`}
            tabIndex={copy ? -1 : undefined}
            className={LINK_CLASS}
          >
            {brand.name}
          </LocalizedClientLink>
          {last && !animated ? null : (
            <Glyph className={last ? "motion-reduce:hidden" : ""} />
          )}
        </li>
      )
    })}
  </ul>
)

const BrandRibbon = ({ brands }: { brands: TileCategory[] }) => {
  if (brands.length === 0) {
    return null
  }
  const animated = brands.length >= 3

  return (
    <nav
      aria-label="Brands"
      data-testid="brand-ribbon"
      className="group w-full overflow-hidden border-y border-line py-2"
    >
      {animated ? (
        <div className="flex w-max items-center motion-safe:animate-[marquee_40s_linear_infinite] group-hover:[animation-play-state:paused] group-focus-within:[animation-play-state:paused] motion-reduce:w-full motion-reduce:justify-center">
          <BrandList brands={brands} animated />
          <BrandList brands={brands} animated copy />
        </div>
      ) : (
        <BrandList brands={brands} animated={false} />
      )}
    </nav>
  )
}

export default BrandRibbon
