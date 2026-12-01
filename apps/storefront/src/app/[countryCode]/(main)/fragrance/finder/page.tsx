import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getRegion } from "@lib/data/regions"
import FragranceFinder from "@modules/fragrance/templates/finder"

type Props = { params: Promise<{ countryCode: string }> }

export const metadata: Metadata = {
  title: "Fragrance finder",
  description: "Find fragrances by family, gender and notes.",
}

export default async function FragranceFinderPage(props: Props) {
  const { countryCode } = await props.params
  const region = await getRegion(countryCode)

  if (!region) {
    notFound()
  }

  return <FragranceFinder currencyCode={region.currency_code} />
}
