import { FRAGRANCE_FAMILIES } from "@lib/fragrance-families"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import FamilyTile from "@modules/fragrance/components/family-tile"
import SectionHeader from "@modules/home/components/section-header"

export const FRAGRANCE_OUTAGE_TEXT =
  "We couldn't load products right now. Please try again."

type FragranceHubProps = { counts: Record<string, number> | null }

const FragranceHub = ({ counts }: FragranceHubProps) => (
  <div className="content-container py-12">
    <SectionHeader as="h1" title="Fragrance families" />
    {counts === null && (
      <p role="status" className="mt-4 text-warm-grey">
        {FRAGRANCE_OUTAGE_TEXT}
      </p>
    )}
    <ul className="grid grid-cols-1 gap-4 xsmall:grid-cols-2 small:grid-cols-3">
      {FRAGRANCE_FAMILIES.map((family) => (
        <li key={family.slug}>
          <FamilyTile
            family={family}
            count={counts === null ? null : counts[family.label] ?? 0}
          />
        </li>
      ))}
    </ul>
    <p className="mt-10">
      <LocalizedClientLink
        href="/fragrance/finder"
        className="inline-flex min-h-[44px] items-center rounded-soft font-serif text-lg text-charcoal underline underline-offset-4 hover:text-gold-deep focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"
      >
        Find your fragrance
      </LocalizedClientLink>
    </p>
  </div>
)

export default FragranceHub
