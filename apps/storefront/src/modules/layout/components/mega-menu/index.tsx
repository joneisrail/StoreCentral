"use client"

import { useEffect, useId, useRef, useState } from "react"

import type { NavLink, NavModel } from "@lib/util/nav-model"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const ring =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-deep"

const linkClass = `flex min-h-[44px] items-center text-charcoal hover:text-gold-deep motion-safe:transition-colors ${ring}`

/**
 * Primary navigation with a disclosure panel for Shop. The panel is placed
 * against the nearest positioned ancestor (the header), so the nav itself and
 * the Shop item stay unpositioned.
 */
export default function MegaMenu({ model }: { model: NavModel }) {
  const [open, setOpen] = useState(false)
  const navRef = useRef<HTMLElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const openedByHover = useRef(false)
  const pointerInNav = useRef(false)
  const panelId = useId()

  const hasPanel =
    model.shopCategories.length > 0 || model.brandGroups.length > 0

  useEffect(() => {
    if (!open) {
      return
    }
    const onPointerDown = (e: PointerEvent) => {
      if (!navRef.current?.contains(e.target as Node)) {
        openedByHover.current = false
        setOpen(false)
      }
    }
    // Escape dismisses the panel wherever focus is (hover-opened panels
    // included); focus returns to the trigger only if it was inside the nav.
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") {
        return
      }
      const focusInside = navRef.current?.contains(document.activeElement)
      openedByHover.current = false
      setOpen(false)
      if (focusInside) {
        triggerRef.current?.focus()
      }
    }
    document.addEventListener("pointerdown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [open])

  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const cancelLeave = () => {
    if (leaveTimer.current) {
      clearTimeout(leaveTimer.current)
      leaveTimer.current = null
    }
  }
  useEffect(() => cancelLeave, [])

  const close = () => {
    cancelLeave()
    openedByHover.current = false
    setOpen(false)
  }

  // A short grace period lets a diagonal pointer path from the trigger to the
  // panel cross the header without closing it on the way.
  const closeSoon = () => {
    cancelLeave()
    leaveTimer.current = setTimeout(close, 150)
  }

  const plainLink = (link: NavLink) => (
    <li key={`${link.label}-${link.href}`}>
      <LocalizedClientLink href={link.href} className={`px-3 ${linkClass}`}>
        {link.label}
      </LocalizedClientLink>
    </li>
  )

  const hasShopColumn = model.shopCategories.length > 0

  const shopAll = (
    <LocalizedClientLink
      href="/store"
      onClick={close}
      className={`font-serif text-lg ${linkClass}`}
    >
      Shop all
    </LocalizedClientLink>
  )

  const panel = (
    <div
      id={panelId}
      data-testid="mega-menu-panel"
      className="absolute inset-x-0 top-full z-40 border-b border-line bg-paper text-charcoal motion-safe:animate-menu-in"
    >
      <div
        className={`content-container grid max-h-[70vh] gap-8 overflow-y-auto py-8 ${
          hasShopColumn ? "grid-cols-[1fr_2fr]" : ""
        }`}
      >
        {hasShopColumn && (
          <div>
            {shopAll}
            <ul className="mt-2">
              {model.shopCategories.map((cat) => (
                <li key={cat.href} className="mb-3">
                  <LocalizedClientLink
                    href={cat.href}
                    onClick={close}
                    className={`font-medium ${linkClass}`}
                  >
                    {cat.label}
                  </LocalizedClientLink>
                  {cat.children.length > 0 && (
                    <ul>
                      {cat.children.map((child) => (
                        <li key={child.href}>
                          <LocalizedClientLink
                            href={child.href}
                            onClick={close}
                            className={`text-warm-grey ${linkClass}`}
                          >
                            {child.label}
                          </LocalizedClientLink>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        {model.brandGroups.length > 0 && (
          <div>
            {!hasShopColumn && shopAll}
            <ul className="gap-x-6 columns-3">
              {model.brandGroups.map((group) => (
                <li key={group.letter} className="mb-3">
                  <p className="break-after-avoid font-serif text-sm text-gold-deep">
                    {group.letter}
                  </p>
                  <ul>
                    {group.brands.map((brand) => (
                      <li key={brand.href}>
                        <LocalizedClientLink
                          href={brand.href}
                          onClick={close}
                          className={linkClass}
                        >
                          {brand.label}
                        </LocalizedClientLink>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
            <LocalizedClientLink
              href={model.brandsHref}
              onClick={close}
              className={`font-serif text-lg ${linkClass}`}
            >
              All brands
            </LocalizedClientLink>
          </div>
        )}
      </div>
    </div>
  )

  return (
    <nav
      ref={navRef}
      aria-label="Primary"
      className="h-full"
      onMouseEnter={() => {
        pointerInNav.current = true
      }}
      onMouseLeave={() => {
        pointerInNav.current = false
      }}
      onBlur={(e) => {
        const next = e.relatedTarget as Node | null
        // No related target: focus went to the page or nowhere. Keep the
        // panel while the pointer is still in the nav (clicking whitespace).
        if (next ? navRef.current?.contains(next) : pointerInNav.current) {
          return
        }
        close()
      }}
    >
      <ul className="flex h-full items-center gap-1 font-sans text-sm">
        {model.primary.map((link) => {
          if (link.href !== "/store" || !hasPanel) {
            return plainLink(link)
          }
          return (
            <li
              key="shop"
              className="flex h-full items-center"
              onMouseEnter={() => {
                cancelLeave()
                if (!open) {
                  openedByHover.current = true
                  setOpen(true)
                }
              }}
              onMouseLeave={closeSoon}
            >
              <button
                ref={triggerRef}
                type="button"
                data-testid="mega-menu-trigger"
                aria-expanded={open}
                aria-controls={panelId}
                // A tap or click follows the hover that already opened the
                // panel, so the first one keeps it open; later ones toggle.
                onClick={() => {
                  if (openedByHover.current) {
                    openedByHover.current = false
                    return
                  }
                  setOpen((v) => !v)
                }}
                className={`h-full px-3 ${linkClass}`}
              >
                {link.label}
              </button>
              {open && panel}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
