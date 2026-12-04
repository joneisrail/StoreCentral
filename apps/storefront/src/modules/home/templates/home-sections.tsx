import { Suspense } from "react"

import { getNewsletterAction, homepageContent } from "@lib/content/homepage"
import { fetchFamilyCounts } from "@lib/data/fragrance-counts"
import type { ResolvedSection } from "@lib/content/homepage-sections"
import {
  getHomepageSections,
  listBrandTiles,
  listSectionProducts,
  listShopTiles,
} from "@lib/data/homepage"
import BrandRibbon from "@modules/home/components/brand-ribbon"
import BrandStrip from "@modules/home/components/brand-strip"
import CategoryGrid from "@modules/home/components/category-grid"
import Editorial from "@modules/home/components/editorial"
import FamilySection from "@modules/home/components/family-section"
import Newsletter from "@modules/home/components/newsletter"
import ProductSection from "@modules/home/components/product-section"
import PromoBanners from "@modules/home/components/promo-banners"
import Statement from "@modules/home/components/statement"

import {
  FamilySkeleton,
  ProductSectionSkeleton,
  RibbonSkeleton,
  TileSkeleton,
} from "./home-skeleton"

const ShopTiles = async () => (
  <CategoryGrid categories={await listShopTiles()} />
)

// One lookup per request feeds both the ribbon and the brand strip: it
// starts in HomeSections and the same promise is handed to both. A rejection
// only empties those two blocks.
type BrandTilesPromise = ReturnType<typeof listBrandTiles>

const Ribbon = async ({ brands }: { brands: BrandTilesPromise }) => (
  <BrandRibbon brands={await brands} />
)

const BrandTiles = async ({ brands }: { brands: BrandTilesPromise }) => (
  <BrandStrip brands={await brands} />
)

const FamilyBlock = async () => {
  const counts = await fetchFamilyCounts().catch(() => ({ ok: false as const }))
  return <FamilySection counts={counts} />
}

export const SectionProducts = async ({
  section,
  regionId,
}: {
  section: ResolvedSection
  regionId: string
}) => {
  const products = await listSectionProducts(section, regionId)
  return (
    <ProductSection
      title={section.title}
      viewAllHref={
        section.kind === "latest"
          ? "/store"
          : `/collections/${section.collection.handle}`
      }
      products={products}
    />
  )
}

export const ProductSections = async ({
  countryCode,
}: {
  countryCode: string
}) => {
  const data = await getHomepageSections(countryCode)
  if (!data) {
    return null
  }
  const { region, sections } = data

  return (
    <>
      {sections.map((section) => (
        <Suspense
          key={`section:${section.id}`}
          fallback={<ProductSectionSkeleton />}
        >
          <SectionProducts section={section} regionId={region.id} />
        </Suspense>
      ))}
    </>
  )
}

// Every lookup sits in its own Suspense and renders nothing when it fails or
// is empty, so one failure never takes the others down.
const HomeSections = ({ countryCode }: { countryCode: string }) => {
  const brands = listBrandTiles().catch(() => [])
  return (
    <>
      <Suspense key="ribbon" fallback={<RibbonSkeleton />}>
        <Ribbon brands={brands} />
      </Suspense>
      <Suspense key="products" fallback={<ProductSectionSkeleton />}>
        <ProductSections countryCode={countryCode} />
      </Suspense>
      <Suspense key="brands" fallback={<TileSkeleton variant="brand" />}>
        <BrandTiles brands={brands} />
      </Suspense>
      <Statement key="statement" statement={homepageContent.statement} />
      <Suspense key="categories" fallback={<TileSkeleton />}>
        <ShopTiles />
      </Suspense>
      <Suspense key="families" fallback={<FamilySkeleton />}>
        <FamilyBlock />
      </Suspense>
      <PromoBanners key="promos" promos={homepageContent.promos} />
      <Editorial key="editorial" blocks={homepageContent.editorial} />
      <Newsletter key="newsletter" action={getNewsletterAction()} />
    </>
  )
}

export default HomeSections
