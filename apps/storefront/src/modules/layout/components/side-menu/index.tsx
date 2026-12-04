"use client"

import useToggleState from "@lib/hooks/use-toggle-state"
import { ArrowRightMini } from "@medusajs/icons"
import Drawer from "@modules/common/components/drawer"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Text, clx } from "@modules/common/components/ui"
import { useId, useState } from "react"
import ModeToggle from "../mode-toggle"
import LanguageSelect from "../language-select"
import { Locale } from "@lib/data/locales"
import { useWishlistCount } from "@modules/wishlist/components/wishlist-provider"
import type { NavLink, NavModel } from "@lib/util/nav-model"

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep"
const bigLink = `inline-flex min-h-[44px] items-center font-serif text-3xl leading-10 text-charcoal hover:text-gold-deep motion-safe:transition-colors ${focusRing}`
const smallLink = `inline-flex min-h-[44px] items-center text-base text-charcoal hover:text-gold-deep motion-safe:transition-colors ${focusRing}`

const childLink = `inline-flex min-h-[44px] items-center text-sm text-warm-grey hover:text-gold-deep motion-safe:transition-colors ${focusRing}`

const slug = (label: string) => label.toLowerCase().trim().replace(/\s+/g, "-")
const linkId = (link: NavLink) =>
  link.href === "/store" ? "store-link" : `${slug(link.label)}-link`

type SideMenuProps = {
  locales: Locale[] | null
  currentLocale: string | null
  storeName: string
  /** Shared nav links, built once by the header. */
  model: NavModel
}

const MenuIcon = () => (
  <svg
    aria-hidden="true"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
  >
    <path d="M4 7h16M4 12h16M4 17h16" />
  </svg>
)

const SideMenu = ({
  locales,
  currentLocale,
  storeName,
  model,
}: SideMenuProps) => {
  const languageToggleState = useToggleState()
  const [open, setOpen] = useState(false)
  const [shopOpen, setShopOpen] = useState(false)
  const shopPanelId = useId()
  const wishlistCount = useWishlistCount()
  const close = () => {
    setOpen(false)
    setShopOpen(false)
  }

  const hasCategories = model.shopCategories.length > 0
  const showBrands = model.brandsHref !== "/store"

  const link = (
    href: string,
    label: string,
    id: string,
    className = bigLink
  ) => (
    <LocalizedClientLink
      href={href}
      className={className}
      onClick={close}
      data-testid={id}
    >
      {label}
    </LocalizedClientLink>
  )

  return (
    <div className="h-full">
      <div className="flex items-center h-full">
        <button
          type="button"
          data-testid="nav-menu-button"
          aria-label="Menu"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
          className={`flex h-11 w-11 items-center justify-center text-charcoal hover:text-gold-deep motion-safe:transition-colors ${focusRing}`}
        >
          <MenuIcon />
        </button>

        <Drawer
          open={open}
          onClose={close}
          title="Menu"
          side="left"
          backdropTestId="side-menu-backdrop"
          panelTestId="nav-menu-popup"
          closeTestId="close-menu-button"
        >
          <div className="flex h-full flex-col justify-between text-sm">
            <ul className="flex flex-col gap-4 items-start justify-start">
              <li>{link("/", "Home", "home-link")}</li>
              {model.primary.map((item) => (
                <li key={item.href} className="w-full">
                  {item.href === "/store" && hasCategories ? (
                    <>
                      <button
                        type="button"
                        data-testid="store-link"
                        aria-expanded={shopOpen}
                        aria-controls={shopPanelId}
                        onClick={() => setShopOpen((v) => !v)}
                        className={`flex min-h-[44px] w-full items-center justify-between font-serif text-3xl leading-10 text-charcoal hover:text-gold-deep motion-safe:transition-colors ${focusRing}`}
                      >
                        {item.label}
                        <ArrowRightMini
                          aria-hidden="true"
                          className={clx(
                            "motion-safe:transition-transform motion-safe:duration-150",
                            shopOpen ? "rotate-90" : ""
                          )}
                        />
                      </button>
                      <ul
                        id={shopPanelId}
                        className={`mt-2 flex-col gap-1 border-l border-line pl-4 ${
                          shopOpen ? "flex" : "hidden"
                        }`}
                      >
                        {shopOpen && (
                          <>
                            <li>
                              {link(
                                item.href,
                                "Shop all",
                                "shop-all-link",
                                smallLink
                              )}
                            </li>
                            {model.shopCategories.map((cat) => (
                              <li key={cat.href}>
                                {link(
                                  cat.href,
                                  cat.label,
                                  `shop-category-${slug(cat.label)}`,
                                  smallLink
                                )}
                                {cat.children.length > 0 && (
                                  <ul className="flex flex-col pl-4">
                                    {cat.children.map((child) => (
                                      <li key={child.href}>
                                        {link(
                                          child.href,
                                          child.label,
                                          `shop-category-${slug(child.label)}`,
                                          childLink
                                        )}
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </li>
                            ))}
                            {showBrands && (
                              <li>
                                {link(
                                  model.brandsHref,
                                  "Brands",
                                  "brands-link",
                                  smallLink
                                )}
                              </li>
                            )}
                          </>
                        )}
                      </ul>
                    </>
                  ) : (
                    link(item.href, item.label, linkId(item))
                  )}
                  {item.href === "/store" && !hasCategories && showBrands && (
                    <div className="mt-1 pl-4">
                      {link(
                        model.brandsHref,
                        "Brands",
                        "brands-link",
                        smallLink
                      )}
                    </div>
                  )}
                </li>
              ))}
              <li>{link("/account", "Account", "account-link")}</li>
              <li>
                <LocalizedClientLink
                  href="/account/wishlist"
                  className={bigLink}
                  onClick={close}
                  data-testid="wishlist-link"
                >
                  Wishlist
                  {wishlistCount > 0 && (
                    <span className="ml-3 text-base text-warm-grey">
                      ({wishlistCount})
                    </span>
                  )}
                </LocalizedClientLink>
              </li>
              <li>{link("/cart", "Cart", "cart-link")}</li>
            </ul>
            <div className="flex flex-col gap-y-6">
              <div className="flex">
                <ModeToggle className="justify-start" />
              </div>
              {!!locales?.length && (
                <div
                  className="flex justify-between"
                  onMouseEnter={languageToggleState.open}
                  onMouseLeave={languageToggleState.close}
                >
                  <LanguageSelect
                    toggleState={languageToggleState}
                    locales={locales}
                    currentLocale={currentLocale}
                  />
                  <ArrowRightMini
                    className={clx(
                      "motion-safe:transition-transform motion-safe:duration-150",
                      languageToggleState.state ? "-rotate-90" : ""
                    )}
                  />
                </div>
              )}
              <Text className="flex justify-between txt-compact-small text-warm-grey">
                &copy; {new Date().getFullYear()} {storeName}. All rights
                reserved.
              </Text>
            </div>
          </div>
        </Drawer>
      </div>
    </div>
  )
}

export default SideMenu
