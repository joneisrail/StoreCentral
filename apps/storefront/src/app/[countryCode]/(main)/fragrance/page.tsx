import { Metadata } from "next"

import { getFamilyCounts } from "@lib/data/fragrance-counts"
import FragranceHub from "@modules/fragrance/templates/hub"

export const metadata: Metadata = {
  title: "Fragrance families",
  description: "Browse our fragrances by family.",
}

export default async function FragrancePage() {
  const result = await getFamilyCounts()
  return <FragranceHub counts={result.ok ? result.counts : null} />
}
