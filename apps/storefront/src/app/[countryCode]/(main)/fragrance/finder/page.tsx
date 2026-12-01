import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getRegion } from "@lib/data/regions"
import FragranceFinder from "@modules/fragrance/templates/finder"

type Props = {
  params: Promise<{ countryCode: string }>
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}

/**
 * The bare finder is indexable. Any query string (a selection, junk, or a
 * zero-result state) is not: those URLs are unbounded and mostly empty.
 */
export async function generateMetadata(props: Props): Promise<Metadata> {
  const searchParams = (await props.searchParams) ?? {}
  const hasParams = Object.keys(searchParams).length > 0

  return {
    title: "Fragrance finder",
    description: "Find fragrances by family, gender and notes.",
    ...(hasParams ? { robots: { index: false } } : {}),
  }
}

export default async function FragranceFinderPage(props: Props) {
  const { countryCode } = await props.params
  const region = await getRegion(countryCode)

  if (!region) {
    notFound()
  }

  return <FragranceFinder currencyCode={region.currency_code} />
}
