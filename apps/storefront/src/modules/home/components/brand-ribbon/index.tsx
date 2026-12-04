import type { TileCategory } from "@lib/data/homepage"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const LINK_CLASS =
  "inline-flex min-h-[44px] min-w-0 max-w-full items-center break-words px-5 font-serif text-xl italic text-charcoal transition-colors hover:text-gold-deep motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"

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
        ? `flex min-w-[100vw] flex-none items-center justify-around ${
            copy
              ? "motion-reduce:hidden group-has-[:focus-visible]:hidden"
              : "motion-reduce:w-full motion-reduce:min-w-0 motion-reduce:flex-initial motion-reduce:flex-wrap motion-reduce:justify-center group-has-[:focus-visible]:w-full group-has-[:focus-visible]:min-w-0 group-has-[:focus-visible]:flex-initial group-has-[:focus-visible]:flex-wrap group-has-[:focus-visible]:justify-center"
          }`
        : "flex flex-wrap items-center justify-center"
    }
  >
    {brands.map((brand, i) => {
      const last = i === brands.length - 1
      return (
        <li
          key={brand.id}
          className={`flex min-w-0 max-w-full items-center ${
            animated
              ? "flex-none motion-reduce:flex-initial group-has-[:focus-visible]:flex-initial"
              : ""
          }`}
        >
          <LocalizedClientLink
            href={`/categories/${brand.handle}`}
            tabIndex={copy ? -1 : undefined}
            className={LINK_CLASS}
          >
            {brand.name}
          </LocalizedClientLink>
          {last && !animated ? null : (
            <Glyph
              className={
                last
                  ? "motion-reduce:hidden group-has-[:focus-visible]:hidden"
                  : ""
              }
            />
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
      {/* While a link has keyboard focus the static wrapped layout shows, so
          the focused link is always on screen. group-has-[:focus-visible], not
          focus-within, so a mouse press does not reflow under the pointer. */}
      {animated ? (
        <div className="flex w-max items-center motion-reduce:w-full motion-safe:animate-[marquee_40s_linear_infinite] group-hover:[animation-play-state:paused] group-focus-within:[animation-play-state:paused] group-has-[:focus-visible]:w-full group-has-[:focus-visible]:animate-none">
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
