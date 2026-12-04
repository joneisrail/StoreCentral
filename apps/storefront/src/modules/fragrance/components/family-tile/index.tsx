import { familyHref, type FragranceFamily } from "@lib/fragrance-families"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

/** Real count text only: null means counts are unavailable and none is shown. */
export function countText(count: number | null): string | null {
  if (count === null) return null
  if (count <= 0) return "No products tagged yet"
  return count === 1 ? "1 product" : `${count} products`
}

type FamilyTileProps = { family: FragranceFamily; count: number | null }

const FamilyTile = ({ family, count }: FamilyTileProps) => {
  const text = countText(count)
  return (
    <LocalizedClientLink
      href={familyHref(family.slug)}
      data-testid="family-tile"
      className="flex min-h-[44px] flex-col justify-center gap-1 rounded-soft border border-line bg-paper px-5 py-6 text-charcoal hover:border-line-strong hover:text-gold-deep focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"
    >
      <span data-testid="family-label" className="font-serif text-xl">
        {family.label}
      </span>
      {text && (
        <span data-testid="family-count" className="text-sm text-warm-grey">
          {text}
        </span>
      )}
    </LocalizedClientLink>
  )
}

export default FamilyTile
