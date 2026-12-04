import { Suspense } from "react"
import Image from "next/image"

import { listLocales } from "@lib/data/locales"
import { getLocale } from "@lib/data/locale-actions"
import { listTopLevelCategories } from "@lib/data/categories"
import { getRegion } from "@lib/data/regions"
import {
  getPopularSearches,
  getTrendingProducts,
} from "@lib/data/search-insights"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import CartButton from "@modules/layout/components/cart-button"
import ModeToggle from "@modules/layout/components/mode-toggle"
import Search from "@modules/layout/components/search"
import SideMenu from "@modules/layout/components/side-menu"
import { buildNavModel } from "@lib/util/nav-model"
import { getStoreName } from "@lib/util/store-name"
import MegaMenu from "@modules/layout/components/mega-menu"
import {
  AccountLink,
  WishlistLink,
} from "@modules/layout/components/nav-icons"

export default async function Nav({ countryCode }: { countryCode: string }) {
  const [locales, currentLocale, region, categories] = await Promise.all([
    listLocales(),
    getLocale(),
    // Only prices in search results need it; a failure must not break the nav.
    getRegion(countryCode).catch(() => null),
    // The menu degrades to plain links without categories.
    listTopLevelCategories().catch(() => null),
  ])
  const model = buildNavModel(categories)
  // Not awaited: the search overlay shows these sections once they arrive,
  // so a slow insights route never holds up the navbar. Both resolve to null
  // on failure and are cached for 5 minutes server-side.
  const searchInsights = Promise.all([
    getPopularSearches(),
    getTrendingProducts(),
  ]).then(([popular, trending]) => ({ popular, trending }))

  return (
    <div className="sticky top-0 inset-x-0 z-50 group">
      {/* Definite height and no vertical padding: the mega menu panel hangs
          off this element and the nav stretches to its full height. */}
      <header className="relative mx-auto h-[72px] border-b border-line bg-ivory motion-safe:duration-200">
        <div className="content-container grid h-full w-full grid-cols-[minmax(106px,1fr)_minmax(0,auto)_minmax(106px,1fr)] items-center text-charcoal small:flex txt-xsmall-plus text-small-regular">
          <div className="flex h-full min-w-0 items-center small:hidden">
            <SideMenu
              locales={locales}
              currentLocale={currentLocale}
              storeName={getStoreName()}
              model={model}
            />
          </div>

          <div className="flex h-full min-w-0 items-center justify-center">
            <LocalizedClientLink
              href="/"
              className="flex min-h-[44px] min-w-0 items-center justify-center small:gap-3 font-serif text-base tracking-normal text-charcoal small:min-w-[44px] small:text-xl small:tracking-widest hover:text-gold-deep focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep"
              data-testid="nav-store-link"
            >
              <Image
                src="/brand/logo-gold.png"
                alt=""
                width={480}
                height={313}
                sizes="(min-width: 1024px) 74px, 62px"
                priority
                className="h-10 w-auto shrink-0 small:h-12"
              />
              {/* Below 1024px the logo stands alone; the name stays in the
                  DOM as the link's accessible name. */}
              <span className="sr-only small:not-sr-only small:block min-w-0 truncate whitespace-nowrap">
                {getStoreName()}
              </span>
            </LocalizedClientLink>
          </div>

          <div className="hidden h-full small:block small:ml-8">
            <MegaMenu model={model} />
          </div>

          <div className="flex h-full min-w-0 items-center justify-end gap-x-1 small:flex-1 small:basis-0 small:gap-x-3">
            <Search
              currencyCode={region?.currency_code ?? ""}
              insights={searchInsights}
            />
            <div className="hidden small:block">
              <ModeToggle />
            </div>
            <WishlistLink className="hidden small:flex" />
            <AccountLink className="hidden small:flex" />
            <Suspense
              fallback={
                <LocalizedClientLink
                  className="flex min-h-[44px] min-w-[44px] items-center gap-2 whitespace-nowrap hover:text-gold-deep"
                  href="/cart"
                  data-testid="nav-cart-link"
                >
                  Cart
                </LocalizedClientLink>
              }
            >
              <CartButton />
            </Suspense>
          </div>
        </div>
      </header>
    </div>
  )
}
