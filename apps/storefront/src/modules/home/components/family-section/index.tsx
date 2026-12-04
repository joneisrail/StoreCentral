import type { FamilyCounts } from "@lib/data/fragrance-counts"
import { FRAGRANCE_FAMILIES } from "@lib/fragrance-families"
import FamilyTile from "@modules/fragrance/components/family-tile"

import SectionHeader from "../section-header"

const FamilySection = ({ counts }: { counts: FamilyCounts }) => {
  if (!counts.ok) {
    return null
  }

  const families = FRAGRANCE_FAMILIES.filter(
    (family) => (counts.counts[family.label] ?? 0) > 0
  )
  if (!families.length) {
    return null
  }

  return (
    <section className="content-container py-12 small:py-24">
      <SectionHeader title="Shop by fragrance family" />
      <ul className="grid grid-cols-2 gap-4 small:grid-cols-4">
        {families.map((family) => (
          <li key={family.slug} className="min-w-0">
            <FamilyTile family={family} count={counts.counts[family.label]} />
          </li>
        ))}
      </ul>
    </section>
  )
}

export default FamilySection
