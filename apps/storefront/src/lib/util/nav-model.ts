import type { HttpTypes } from "@medusajs/types"

import { BRANDS_CATEGORY_HANDLE, footerCategories } from "./footer-categories"

export type NavLink = { label: string; href: string }
export type BrandGroup = { letter: string; brands: NavLink[] }
export type NavModel = {
  primary: NavLink[]
  shopCategories: Array<NavLink & { children: NavLink[] }>
  brandGroups: BrandGroup[]
  brandsHref: string
}

export const MAX_MENU_BRANDS = 36
const MAX_CATEGORY_CHILDREN = 8

/**
 * The store's sort control writes `sortBy=<index>/sort/created_at:desc` into
 * the query string (InstantSearch routing, see getSortOptions), so this is the
 * link to the newest-first listing.
 */
const NEW_ARRIVALS_HREF = `/store?${new URLSearchParams({
  sortBy: "product/sort/created_at:desc",
})}`

type Category = HttpTypes.StoreProductCategory

const isNamed = (c: Category | null | undefined): c is Category =>
  Boolean(c?.handle?.trim() && c?.name?.trim())

const toLink = (c: Category): NavLink => ({
  label: c.name,
  href: `/categories/${c.handle}`,
})

const groupLetter = (name: string) => {
  const first = name.trim().charAt(0).toUpperCase()

  return /^[A-Z]$/.test(first) ? first : "#"
}

/**
 * The links the header, mega menu and mobile drawer share, built from the
 * category list (requested with `*category_children, *parent_category`).
 */
export function buildNavModel(
  categories: HttpTypes.StoreProductCategory[] | null | undefined
): NavModel {
  const valid = (categories ?? []).filter(isNamed)
  const brands = valid.find(
    (c) => !c.parent_category && c.handle === BRANDS_CATEGORY_HANDLE
  )

  const shopCategories = footerCategories(valid).map((c) => ({
    ...toLink(c),
    children: (c.category_children ?? [])
      .filter(isNamed)
      .slice(0, MAX_CATEGORY_CHILDREN)
      .map(toLink),
  }))

  const sorted = (brands?.category_children ?? [])
    .filter(isNamed)
    .sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }))
    .slice(0, MAX_MENU_BRANDS)

  const groups = new Map<string, NavLink[]>()

  for (const brand of sorted) {
    const letter = groupLetter(brand.name)

    groups.set(letter, [...(groups.get(letter) ?? []), toLink(brand)])
  }

  // Letters in order, with the non-letter group last.
  const brandGroups = Array.from(groups.entries())
    .sort(([a], [b]) => (a === "#" ? 1 : b === "#" ? -1 : a.localeCompare(b)))
    .map(([letter, links]) => ({ letter, brands: links }))

  return {
    primary: [
      { label: "Shop", href: "/store" },
      { label: "Fragrance", href: "/fragrance" },
      { label: "New Arrivals", href: NEW_ARRIVALS_HREF },
    ],
    shopCategories,
    brandGroups,
    brandsHref: brands ? `/categories/${BRANDS_CATEGORY_HANDLE}` : "/store",
  }
}
