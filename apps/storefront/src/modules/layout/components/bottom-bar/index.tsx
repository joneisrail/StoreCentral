"use client"

import { useParams, usePathname } from "next/navigation"
import type { ReactNode } from "react"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useWishlistCount } from "@modules/wishlist/components/wishlist-provider"
import { OPEN_SEARCH_EVENT } from "@modules/layout/components/search/open-event"

const item =
  "relative flex min-h-[44px] flex-1 flex-col items-center justify-center gap-y-0.5 py-1.5 text-[11px] leading-none text-charcoal hover:text-gold-deep motion-safe:transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep aria-[current=page]:text-gold-deep aria-[current=page]:font-semibold"

const svgProps = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
}

const HomeIcon = () => (
  <svg {...svgProps}>
    <path d="M3 11l9-8 9 8M5 10v10h14V10" />
  </svg>
)
const ShopIcon = () => (
  <svg {...svgProps}>
    <path d="M4 4h16l-1 5H5L4 4zM5 9v11h14V9" />
  </svg>
)
const SearchIcon = () => (
  <svg {...svgProps}>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-4-4" />
  </svg>
)
const HeartIcon = () => (
  <svg {...svgProps}>
    <path d="M12 20s-8-5-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 9c0 6-8 11-8 11z" />
  </svg>
)
const CartIcon = () => (
  <svg {...svgProps}>
    <path d="M3 4h2l2 11h11l2-8H6" />
    <circle cx="9" cy="19" r="1" />
    <circle cx="17" cy="19" r="1" />
  </svg>
)

/**
 * Normalised path. The browser URL normally has no country prefix (the
 * middleware rewrites internally), so the first segment is dropped only when
 * it equals the current country code, e.g. /us/store -> /store.
 */
const normalizePath = (pathname: string, countryCode?: string) => {
  const segments = pathname.split("/").filter(Boolean)
  if (countryCode && segments[0] === countryCode) segments.shift()
  return `/${segments.join("/")}`
}

const Badge = ({ count, testId }: { count: number; testId: string }) => (
  <span
    className="absolute right-1/4 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-charcoal px-1 text-[10px] leading-none text-ivory"
    data-testid={testId}
    aria-hidden="true"
  >
    {count}
  </span>
)

export default function BottomBar({ cartCount }: { cartCount: number }) {
  const { countryCode } = useParams<{ countryCode?: string }>()
  const path = normalizePath(usePathname() ?? "/", countryCode)
  const wishlistCount = useWishlistCount()

  const isActive = (href: string) =>
    href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`)

  const link = (
    href: string,
    label: string,
    icon: ReactNode,
    badge?: ReactNode,
    name?: string
  ) => (
    <LocalizedClientLink
      href={href}
      className={item}
      aria-current={isActive(href) ? "page" : undefined}
      aria-label={name}
      data-testid={`bottom-bar-${label.toLowerCase()}`}
    >
      {icon}
      <span>{label}</span>
      {badge}
    </LocalizedClientLink>
  )

  return (
    <nav
      aria-label="Mobile"
      data-testid="bottom-bar"
      className="fixed inset-x-0 bottom-0 z-40 flex h-[calc(var(--bottom-bar-h)+env(safe-area-inset-bottom))] border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] small:hidden"
    >
      {link("/", "Home", <HomeIcon />)}
      {link("/store", "Shop", <ShopIcon />)}
      <button
        type="button"
        className={item}
        aria-haspopup="dialog"
        data-testid="bottom-bar-search"
        onClick={(e) =>
          window.dispatchEvent(
            new CustomEvent(OPEN_SEARCH_EVENT, {
              detail: { opener: e.currentTarget },
            })
          )
        }
      >
        <SearchIcon />
        <span>Search</span>
      </button>
      {link(
        "/account/wishlist",
        "Wishlist",
        <HeartIcon />,
        wishlistCount > 0 && (
          <Badge count={wishlistCount} testId="bottom-bar-wishlist-count" />
        ),
        wishlistCount > 0 ? `Wishlist, ${wishlistCount} saved` : undefined
      )}
      {link(
        "/cart",
        "Cart",
        <CartIcon />,
        cartCount > 0 && (
          <Badge count={cartCount} testId="bottom-bar-cart-count" />
        ),
        cartCount > 0
          ? `Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`
          : undefined
      )}
    </nav>
  )
}
