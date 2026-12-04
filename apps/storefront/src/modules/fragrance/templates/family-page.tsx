import type { FragranceFamily } from "@lib/fragrance-families"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import type { CatalogView } from "@modules/store/components/store-hits/view-state"
import SectionHeader from "@modules/home/components/section-header"
import StoreTemplate from "@modules/store/templates"

export const FAMILY_ATTRIBUTE = "fragrance_family"

export const emptyFamilyText = (label: string) =>
  `No products are tagged ${label} yet.`

const LINK =
  "inline-flex min-h-[44px] items-center rounded-soft underline underline-offset-4 hover:text-gold-deep focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"

type FamilyPageProps = {
  family: FragranceFamily
  /** Product count per family label; null when counts are unavailable. */
  counts: Record<string, number> | null
  currencyCode: string
  initialView?: CatalogView
}

const FamilyPage = ({
  family,
  counts,
  currencyCode,
  initialView,
}: FamilyPageProps) => {
  // Counts only decide when they are known; without them the listing renders.
  if (counts !== null && (counts[family.label] ?? 0) <= 0) {
    return (
      <div className="content-container py-12">
        <SectionHeader as="h1" title={family.label} />
        <p className="mt-4 text-warm-grey">{emptyFamilyText(family.label)}</p>
        <p className="mt-6 flex flex-wrap gap-x-6 text-charcoal">
          <LocalizedClientLink href="/fragrance" className={LINK}>
            Fragrance families
          </LocalizedClientLink>
          <LocalizedClientLink href="/store" className={LINK}>
            All products
          </LocalizedClientLink>
        </p>
      </div>
    )
  }

  return (
    <StoreTemplate
      currencyCode={currencyCode}
      initialView={initialView}
      heading={family.label}
      lockedFilter={{ attribute: FAMILY_ATTRIBUTE, value: family.label }}
    />
  )
}

export default FamilyPage
