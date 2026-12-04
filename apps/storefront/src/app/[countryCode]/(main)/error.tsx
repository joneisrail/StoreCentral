"use client"

import { useEffect } from "react"

import { Button } from "@modules/common/components/ui"
import StatusPage, { SECONDARY_LINK } from "@modules/common/components/status-page"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

// Shown when a server component throws, for example when the store backend is
// unreachable. The digest lets the failure be matched to the server log without
// putting the error text in front of shoppers.
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error("Storefront page error", error.digest ?? "")
  }, [error])

  return (
    <StatusPage
      role="alert"
      title="Something went wrong"
      message="We could not load this page. Please try again in a moment."
    >
      <Button type="button" onClick={reset}>
        Try again
      </Button>
      <LocalizedClientLink href="/" className={SECONDARY_LINK}>
        Home
      </LocalizedClientLink>
    </StatusPage>
  )
}
