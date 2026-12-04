import { Heading } from "@modules/common/components/ui"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { getSitePageHref } from "@lib/content/site-pages"
import React from "react"

const Help = () => {
  const contactHref = getSitePageHref("contact")

  if (!contactHref) return null

  return (
    <div className="mt-6">
      <Heading className="text-large-semi text-charcoal">Need help?</Heading>
      <div className="text-base-regular text-charcoal my-2">
        <ul className="gap-y-2 flex flex-col">
          <li>
            <LocalizedClientLink href={contactHref} className="inline-flex items-center min-h-[44px] underline hover:text-gold-deep">Contact</LocalizedClientLink>
          </li>
          <li>
            <LocalizedClientLink href={contactHref} className="inline-flex items-center min-h-[44px] underline hover:text-gold-deep">
              Returns & Exchanges
            </LocalizedClientLink>
          </li>
        </ul>
      </div>
    </div>
  )
}

export default Help
