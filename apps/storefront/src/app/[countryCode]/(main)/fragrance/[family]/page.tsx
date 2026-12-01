import { Metadata } from "next"
import { notFound } from "next/navigation"

import { getFamilyCounts } from "@lib/data/fragrance-counts"
import { getRegion } from "@lib/data/regions"
import { familyFromSlug } from "@lib/fragrance-families"
import FamilyPage from "@modules/fragrance/templates/family-page"
import { parseView } from "@modules/store/components/store-hits/view-state"

type Props = {
  params: Promise<{ countryCode: string; family: string }>
  searchParams: Promise<{ view?: string | string[] }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { family: slug } = await props.params
  const family = familyFromSlug(slug)

  if (!family) {
    notFound()
  }

  const result = await getFamilyCounts()
  const empty = result.ok && (result.counts[family.label] ?? 0) <= 0

  return {
    title: `${family.label} fragrances`,
    ...(empty ? { robots: { index: false } } : {}),
  }
}

export default async function FragranceFamilyPage(props: Props) {
  const { countryCode, family: slug } = await props.params
  const family = familyFromSlug(slug)

  if (!family) {
    notFound()
  }

  const [region, result, searchParams] = await Promise.all([
    getRegion(countryCode),
    getFamilyCounts(),
    props.searchParams,
  ])

  if (!region) {
    notFound()
  }

  return (
    <FamilyPage
      family={family}
      counts={result.ok ? result.counts : null}
      currencyCode={region.currency_code}
      initialView={parseView(searchParams.view)}
    />
  )
}
