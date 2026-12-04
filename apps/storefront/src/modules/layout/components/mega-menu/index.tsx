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
  const panelId = useId()

  const hasPanel =
    model.shopCategories.length > 0 || model.brandGroups.length > 0

  useEffect(() => {
    if (!open) {
      return
    }
    const onPointerDown = (e: PointerEvent) => {
      if (!navRef.current?.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener("pointerdown", onPointerDown)
    return () => document.removeEventListener("pointerdown", onPointerDown)
  }, [open])

  const close = () => setOpen(false)

  const plainLink = (link: NavLink) => (
    <li key={`${link.label}-${link.href}`}>
      <LocalizedClientLink href={link.href} className={`px-3 ${linkClass}`}>
        {link.label}
      </LocalizedClientLink>
    </li>
  )

  const panel = (
    <div
      id={panelId}
      data-testid="mega-menu-panel"
      className="absolute inset-x-0 top-full z-40 border-b border-line bg-paper text-charcoal motion-safe:animate-menu-in"
    >
      <div className="content-container grid max-h-[70vh] gap-8 overflow-y-auto py-8 md:grid-cols-[1fr_2fr]">
        <div>
          <LocalizedClientLink
            href="/store"
            onClick={close}
            className={`font-serif text-lg ${linkClass}`}
          >
            Shop all
          </LocalizedClientLink>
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
        {model.brandGroups.length > 0 && (
          <div>
            <ul className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
              {model.brandGroups.map((group) => (
                <li key={group.letter} className="mb-3">
                  <p className="font-serif text-sm text-gold-deep">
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
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          setOpen(false)
          triggerRef.current?.focus()
        }
      }}
      onBlur={(e) => {
        const next = e.relatedTarget as Node | null
        if (open && !(next && navRef.current?.contains(next))) {
          setOpen(false)
        }
      }}
    >
      <ul className="flex items-center gap-1 font-sans text-sm">
        {model.primary.map((link) => {
          if (link.label !== "Shop" || !hasPanel) {
            return plainLink(link)
          }
          return (
            <li
              key="shop"
              onMouseEnter={() => setOpen(true)}
              onMouseLeave={() => setOpen(false)}
            >
              <button
                ref={triggerRef}
                type="button"
                data-testid="mega-menu-trigger"
                aria-expanded={open}
                aria-controls={panelId}
                // A pointer click follows the hover that already opened the
                // panel (or the tap's emulated hover), so it must not toggle
                // it shut; a keyboard activation (detail 0) toggles.
                onClick={(e) =>
                  e.detail > 0 ? setOpen(true) : setOpen((v) => !v)
                }
                className={`px-3 ${linkClass}`}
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
