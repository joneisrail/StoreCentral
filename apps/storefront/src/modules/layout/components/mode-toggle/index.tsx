"use client"

import { useEffect, useState } from "react"

import {
  modeCookieString,
  otherMode,
  parseMode,
  type ColorMode,
} from "@lib/util/color-mode"

const ring =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-deep focus-visible:ring-offset-2"

export default function ModeToggle({ className }: { className?: string }) {
  // Initial render assumes dark so server and client markup match; the real
  // mode (set on <html> by the root layout) is read in the effect.
  const [mode, setMode] = useState<ColorMode>("dark")

  useEffect(() => {
    setMode(parseMode(document.documentElement.dataset.mode))
  }, [])

  const toggle = () => {
    const next = otherMode(parseMode(document.documentElement.dataset.mode))
    document.documentElement.dataset.mode = next
    setMode(next)
    try {
      document.cookie = modeCookieString(next, location.protocol === "https:")
    } catch {
      // Cookies blocked: the switch still works for this page view.
    }
  }

  const label =
    mode === "dark" ? "Switch to light mode" : "Switch to dark mode"

  return (
    <button
      type="button"
      data-testid="mode-toggle"
      aria-label={label}
      onClick={toggle}
      className={`flex min-h-[44px] min-w-[44px] items-center justify-center hover:text-gold-deep motion-safe:transition-colors ${ring}${
        className ? ` ${className}` : ""
      }`}
    >
      <svg
        aria-hidden="true"
        focusable="false"
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {mode === "dark" ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
          </>
        ) : (
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        )}
      </svg>
    </button>
  )
}
